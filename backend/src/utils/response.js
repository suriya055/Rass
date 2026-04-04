/**
 * Standardized API response helpers
 */

const success = (res, data = {}, message = 'Success', statusCode = 200) => {
  return res.status(statusCode).json({
    status: 'success',
    message,
    data,
  });
};

const error = (res, message = 'Something went wrong', statusCode = 500, details = null) => {
  const body = { status: 'error', message };
  if (details) body.details = details;
  return res.status(statusCode).json(body);
};

const paginated = (res, data, total, page, limit) => {
  return res.status(200).json({
    status: 'success',
    data,
    pagination: {
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages: Math.ceil(total / limit),
    },
  });
};

module.exports = { success, error, paginated };
