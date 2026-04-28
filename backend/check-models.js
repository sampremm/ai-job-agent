require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { decryptKey } = require('./src/utils/crypto');

async function main() {
  const prisma = new PrismaClient();
  try {
    const user = await prisma.user.findFirst({ where: { geminiKeyEnc: { not: null } } });
    if (!user) {
      console.log('No user found with a Gemini key.');
      return;
    }
    const key = decryptKey(user.geminiKeyEnc);
    //console.log('Key:', key.slice(0, 5) + '...');
    
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`);
    const data = await res.json();
    if (data.error) {
      console.error('API Error:', data.error);
    } else if (data.models) {
      console.log('Available models:');
      data.models.forEach(m => console.log(` - ${m.name} (methods: ${m.supportedGenerationMethods.join(', ')})`));
    } else {
      console.log('Unknown response:', data);
    }
  } catch (err) {
    console.error('Fatal error:', err);
  } finally {
    await prisma.$disconnect();
  }
}
main();
