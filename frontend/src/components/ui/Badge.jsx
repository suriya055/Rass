const STATUS_MAP = {
  // Campaigns
  pending: { class: 'badge-warning', label: 'Pending' },
  sending: { class: 'badge-info', label: 'Sending' },
  completed: { class: 'badge-success', label: 'Completed' },
  canceled: { class: 'badge-muted', label: 'Canceled' },

  new: { class: 'badge-info', label: 'New' },
  contacted: { class: 'badge-warning', label: 'Contacted' },
  interested: { class: 'badge-primary', label: 'Interested' },
  enrolled: { class: 'badge-success', label: 'Enrolled' },
  dropped: { class: 'badge-danger', label: 'Dropped' },
  ready: { class: 'badge-success', label: 'Ready' },
  processing: { class: 'badge-warning', label: 'Processing' },
  failed: { class: 'badge-danger', label: 'Failed' },
  outdated: { class: 'badge-muted', label: 'Outdated' },
  uploading: { class: 'badge-info', label: 'Uploading' },
  manual: { class: 'badge-primary', label: 'Manual' },
  whatsapp: { class: 'badge-whatsapp', label: 'WhatsApp' },
  ADMIN: { class: 'badge-danger', label: 'Admin' },
  STAFF: { class: 'badge-info', label: 'Staff' },
};

export default function Badge({ status, custom }) {
  if (custom) return <span className={`badge ${custom.class}`}>{custom.label}</span>;
  const map = STATUS_MAP[status] || { class: 'badge-muted', label: status };
  return <span className={`badge ${map.class}`}>{map.label}</span>;
}
