const Chat = require('../models/Chat');
const Lead = require('../models/Lead');
const WhatsAppUser = require('../models/WhatsAppUser');
const KnowledgeDocument = require('../models/KnowledgeDocument');
const { success, error } = require('../utils/response');

exports.getDashboardStats = async (req, res) => {
  try {
    const [totalUsers, totalChats, totalLeads, kbDocs, flaggedChats, takeoverChats, newLeads] =
      await Promise.all([
        WhatsAppUser.countDocuments(),
        Chat.countDocuments(),
        Lead.countDocuments(),
        KnowledgeDocument.countDocuments({ status: 'ready' }),
        Chat.countDocuments({ isFlagged: true }),
        Chat.countDocuments({ humanTakeover: true }),
        Lead.countDocuments({ status: 'new' }),
      ]);

    // Leads by status
    const leadsByStatus = await Lead.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    // Leads by course
    const leadsByCourse = await Lead.aggregate([
      { $group: { _id: '$courseInterest', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]);

    // Daily conversations (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const dailyChats = await Chat.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // Daily leads (last 7 days)
    const dailyLeads = await Lead.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    return success(res, {
      overview: {
        totalUsers,
        totalChats,
        totalLeads,
        kbDocs,
        flaggedChats,
        takeoverChats,
        newLeads,
      },
      leadsByStatus,
      leadsByCourse,
      dailyChats,
      dailyLeads,
    });
  } catch (err) {
    console.error('Analytics error:', err);
    return error(res, 'Failed to fetch analytics.', 500);
  }
};
