// Menu image storage.
//  - S3_BUCKET set -> Amazon S3 (on EC2 the instance's IAM Role is used when no keys are given)
//  - otherwise     -> local disk (data/uploads), only for quick local tests
const fs = require('fs');
const path = require('path');

function s3Storage() {
  const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
  const hasKeys = process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY;
  const s3 = new S3Client({
    region: process.env.AWS_REGION || 'ap-south-1',
    ...(process.env.S3_ENDPOINT ? { endpoint: process.env.S3_ENDPOINT, forcePathStyle: true } : {}), // MinIO / test servers
    ...(hasKeys ? { credentials: { accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY } } : {}),
  });
  const Bucket = process.env.S3_BUCKET;
  console.log('Menu images are stored in Amazon S3 bucket:', Bucket);
  return {
    mode: 's3',
    putObject: (Key, Body, ContentType) => s3.send(new PutObjectCommand({ Bucket, Key, Body, ContentType })),
    getObject: (Key) => s3.send(new GetObjectCommand({ Bucket, Key })),
    deleteObject: async (Key) => { try { await s3.send(new DeleteObjectCommand({ Bucket, Key })); } catch (e) { console.error('S3 delete failed', Key, e.message); } },
  };
}

function diskStorage() {
  const ROOT = path.join(process.env.DATA_DIR || path.join(__dirname, '..', '..', 'data'), 'uploads');
  const full = (key) => { const p = path.join(ROOT, key); if (!p.startsWith(ROOT)) throw new Error('Invalid key'); return p; };
  console.log('Menu images are stored on local disk:', ROOT);
  return {
    mode: 'disk',
    async putObject(key, buffer) { const p = full(key); await fs.promises.mkdir(path.dirname(p), { recursive: true }); await fs.promises.writeFile(p, buffer); },
    async getObject(key) { const p = full(key); await fs.promises.access(p); return { Body: fs.createReadStream(p) }; },
    async deleteObject(key) { try { await fs.promises.unlink(full(key)); } catch (e) { console.error('Delete failed', key, e.message); } },
  };
}

module.exports = process.env.S3_BUCKET ? s3Storage() : diskStorage();
