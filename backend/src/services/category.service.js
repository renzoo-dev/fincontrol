const prisma = require('../lib/prisma');

function sanitizeCategory(category) {
  return {
    id: category.id,
    name: category.name,
    description: category.description,
    type: category.type,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}

async function listCategories(type) {
  const categories = await prisma.category.findMany({
    where: { deletedAt: null, ...(type ? { type } : {}) },
    orderBy: { name: 'asc' },
  });

  return categories.map(sanitizeCategory);
}

module.exports = { listCategories };
