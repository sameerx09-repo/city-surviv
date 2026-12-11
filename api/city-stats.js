const { getLiveCityCounts } = require('./_cityStore');

module.exports = async (req, res) => {
  const cities = await getLiveCityCounts();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = 200;
  res.end(JSON.stringify({ cities }));
};
