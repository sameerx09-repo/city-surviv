const { getLiveCityCounts } = require('./_cityStore');

module.exports = (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = 200;
  res.end(JSON.stringify({ cities: getLiveCityCounts() }));
};
