// Safe preview endpoint: no Firebase SDK, credentials or production operations.
export default function handler(_req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(503).json({error:'SETUP_PENDING',message:'This is a setup preview. Account services are not enabled.'});
}
