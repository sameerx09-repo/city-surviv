const { recordHeartbeat, getLiveCityCounts } = require('./_cityStore');

module.exports = async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  const clientId = (req.query && req.query.clientId) || url.searchParams.get('clientId');
  const city = (req.query && req.query.city) || url.searchParams.get('city');

  await recordHeartbeat(clientId, city);
  const cities = await getLiveCityCounts();

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = 200;
  res.end(JSON.stringify({ cities }));
};
