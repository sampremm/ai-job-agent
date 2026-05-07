const fs = require('fs');
const path = require('path');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

const UPLOADS_DIR = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR);

// S3 Configuration (Optional)
const s3Client = process.env.S3_ACCESS_KEY ? new S3Client({
  region: process.env.S3_REGION || 'auto',
  endpoint: process.env.S3_ENDPOINT,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY,
    secretAccessKey: process.env.S3_SECRET_KEY,
  },
}) : null;

async function saveFile(file) {
  const fileName = `${Date.now()}-${file.originalname}`;
  
  if (s3Client) {
    // S3/R2 Upload
    const command = new PutObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: fileName,
      Body: file.buffer,
      ContentType: file.mimetype,
    });
    await s3Client.send(command);
    return `s3://${process.env.S3_BUCKET}/${fileName}`;
  } else {
    // Local Fallback
    const filePath = path.join(UPLOADS_DIR, fileName);
    fs.writeFileSync(filePath, file.buffer);
    return `local://${fileName}`;
  }
}

module.exports = { saveFile, UPLOADS_DIR };
export {};
