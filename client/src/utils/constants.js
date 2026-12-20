// These mirror the server's allowed values and length limits.
export const TYPES = { incident: 'Incident', service_request: 'Service request' };
export const CATEGORIES = {
  hardware: 'Hardware',
  software: 'Software',
  network: 'Network',
  access: 'Access',
  other: 'Other',
};
export const PRIORITIES = { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical' };
export const STATUSES = { open: 'Open', in_progress: 'In progress', resolved: 'Resolved' };
export const SORTS = {
  '-createdAt': 'Newest first',
  createdAt: 'Oldest first',
  '-updatedAt': 'Recently updated',
  '-priority': 'Highest priority',
  priority: 'Lowest priority',
};
export const ROLES = { employee: 'Employee', agent: 'Support agent' };
export const LIMITS = { title: 150, description: 5000, comment: 2000, resolution: 5000 };
export const PAGE_SIZE = 10;
