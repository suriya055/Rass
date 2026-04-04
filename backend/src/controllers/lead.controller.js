const Lead = require('../models/Lead');
const { success, error, paginated } = require('../utils/response');

exports.list = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, course, search } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (course) filter.courseInterest = new RegExp(course, 'i');
    if (search) {
      filter.$or = [
        { name: new RegExp(search, 'i') },
        { phone: new RegExp(search, 'i') },
      ];
    }

    const total = await Lead.countDocuments(filter);
    const leads = await Lead.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate('assignedTo', 'name staffId');

    return paginated(res, leads, total, page, limit);
  } catch (err) {
    return error(res, 'Failed to fetch leads.', 500);
  }
};

exports.update = async (req, res) => {
  try {
    const { status, notes, assignedTo, courseInterest } = req.body;
    const updateData = {};
    if (status) updateData.status = status;
    if (notes !== undefined) updateData.notes = notes;
    if (assignedTo) updateData.assignedTo = assignedTo;
    if (courseInterest !== undefined) updateData.courseInterest = courseInterest;

    const lead = await Lead.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true }
    );
    if (!lead) return error(res, 'Lead not found.', 404);
    return success(res, { lead }, 'Lead updated.');
  } catch (err) {
    return error(res, 'Failed to update lead.', 500);
  }
};

exports.setConsent = async (req, res) => {
  try {
    const { consentStatus } = req.body;
    if (!['unknown', 'opted_in', 'opted_out'].includes(consentStatus)) {
      return error(res, 'Invalid consentStatus.', 400);
    }

    const lead = await Lead.findById(req.params.id);
    if (!lead) return error(res, 'Lead not found.', 404);

    const now = new Date();
    const leadUpdate = { consentStatus };
    if (consentStatus === 'opted_in') {
      leadUpdate.optedInAt = now;
      leadUpdate.optedOutAt = null;
    } else if (consentStatus === 'opted_out') {
      leadUpdate.optedOutAt = now;
    }
    leadUpdate.consentUpdatedAt = now;
    leadUpdate.consentUpdatedBy = req.staff?._id || null;

    const updated = await Lead.findByIdAndUpdate(req.params.id, leadUpdate, { new: true });

    // Ensure WhatsAppUser exists and is updated (canonical)
    const WhatsAppUser = require('../models/WhatsAppUser');
    const waUpdate = { consentStatus };
    if (consentStatus === 'opted_in') {
      waUpdate.optedInAt = now;
      waUpdate.optedInSource = 'admin';
      waUpdate.optedOutAt = null;
      waUpdate.optedOutReason = null;
    } else if (consentStatus === 'opted_out') {
      waUpdate.optedOutAt = now;
      waUpdate.optedOutReason = 'admin';
    }
    waUpdate.consentUpdatedAt = now;
    waUpdate.consentUpdatedBy = req.staff?._id || null;
    await WhatsAppUser.findOneAndUpdate(
      { phone: updated.phone },
      { $setOnInsert: { phone: updated.phone }, $set: waUpdate },
      { upsert: true }
    );

    return success(res, { lead: updated }, 'Consent updated.');
  } catch (err) {
    return error(res, 'Failed to update consent.', 500);
  }
};

exports.deleteLead = async (req, res) => {
  try {
    await Lead.findByIdAndDelete(req.params.id);
    return success(res, {}, 'Lead deleted.');
  } catch (err) {
    return error(res, 'Failed to delete lead.', 500);
  }
};

exports.exportCsv = async (req, res) => {
  try {
    const leads = await Lead.find({}).sort({ createdAt: -1 }).lean();
    const header = 'Name,Phone,Course Interest,Status,Source,Consent Status,Created At\n';
    const rows = leads.map((l) =>
      [l.name, l.phone, l.courseInterest || '', l.status, l.source, l.consentStatus || 'unknown', new Date(l.createdAt).toLocaleString()].join(',')
    );
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="leads.csv"');
    return res.send(header + rows.join('\n'));
  } catch (err) {
    return error(res, 'Failed to export leads.', 500);
  }
};

exports.create = async (req, res) => {
  try {
    const { name, phone, courseInterest, notes } = req.body;
    if (!name || !phone) return error(res, 'Name and phone are required.', 400);
    const lead = await Lead.create({ name, phone, courseInterest, notes, source: 'manual' });
    return success(res, { lead }, 'Lead created.', 201);
  } catch (err) {
    return error(res, 'Failed to create lead.', 500);
  }
};

exports.importLeads = async (req, res) => {
  if (!req.file) return error(res, 'No CSV file uploaded.', 400);

  const fs = require('fs');
  const csv = require('csv-parser');
  const results = [];
  const errors = [];
  let processed = 0;

  fs.createReadStream(req.file.path)
    .pipe(csv())
    .on('data', (data) => {
      // Normalize keys (case-insensitive)
      const normalized = {};
      Object.keys(data).forEach((k) => { normalized[k.toLowerCase().trim()] = data[k]; });

      const name = normalized.name || normalized.student || normalized.fullname;
      let phone = normalized.phone || normalized.mobile || normalized.contact;
      const course = normalized.course || normalized.interest || normalized.courseinterest;
      const notes = normalized.notes || normalized.remarks;

      if (!name || !phone) {
        errors.push(`Row ${processed + 1}: Missing name or phone`);
      } else {
        // Simple phone normalization: remove non-digits, ensure +91 prefix for Indian numbers
        phone = phone.toString().replace(/\D/g, '');
        if (phone.length === 10) phone = `+91${phone}`;
        else if (phone.length > 10 && !phone.startsWith('+')) phone = `+${phone}`;

        results.push({
          name: name.trim(),
          phone,
          courseInterest: course?.trim() || '',
          notes: notes?.trim() || '',
          source: 'import',
          status: 'new'
        });
      }
      processed++;
    })
    .on('end', async () => {
      try {
        let created = 0;
        let skipped = 0;

        for (const item of results) {
          // Check for existing phone in leads
          const exists = await Lead.findOne({ phone: item.phone });
          if (exists) {
            skipped++;
            continue;
          }
          await Lead.create(item);
          created++;
        }

        // Clean up temp file
        fs.unlinkSync(req.file.path);

        return success(res, { 
          total: processed, 
          created, 
          skipped, 
          errors 
        }, `Import complete: ${created} new leads added.`);
      } catch (err) {
        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return error(res, 'Failed to process CSV records.', 500);
      }
    });
};
