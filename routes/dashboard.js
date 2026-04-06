const express = require('express');
const { Op, fn, col, literal } = require('sequelize');
const FinancialRecord = require('../models/FinancialRecord');
const auth = require('../middleware/auth');

const router = express.Router();

// Get dashboard summary
router.get('/summary', auth, async (req, res) => {
  try {
    let where = {};
    
    // Role-based data access
    if (req.user.role === 'viewer') {
      where.userId = req.user.id;
    }
    
    // Total income and expenses
    const totals = await FinancialRecord.findAll({
      where,
      attributes: [
        'type',
        [fn('SUM', col('amount')), 'total']
      ],
      group: ['type']
    });
    
    const income = totals.find(t => t.type === 'income')?.dataValues.total || 0;
    const expense = totals.find(t => t.type === 'expense')?.dataValues.total || 0;
    const netBalance = income - expense;
    
    // Category wise totals
    const categoryTotals = await FinancialRecord.findAll({
      where,
      attributes: [
        'category',
        'type',
        [fn('SUM', col('amount')), 'total']
      ],
      group: ['category', 'type']
    });
    
    // Recent activity (last 5 records)
    const recentActivity = await FinancialRecord.findAll({
      where,
      limit: 5,
      order: [['createdAt', 'DESC']]
    });
    
    // Monthly trends (current year)
    const currentYear = new Date().getFullYear();
    const monthlyTrends = await FinancialRecord.findAll({
      where: {
        ...where,
        date: {
          [Op.gte]: new Date(`${currentYear}-01-01`),
          [Op.lt]: new Date(`${currentYear + 1}-01-01`)
        }
      },
      attributes: [
        [fn('strftime', '%m', col('date')), 'month'],
        'type',
        [fn('SUM', col('amount')), 'total']
      ],
      group: ['month', 'type'],
      order: [[literal('month'), 'ASC']]
    });
    
    res.json({
      totals: {
        income: parseFloat(income),
        expense: parseFloat(expense),
        netBalance: parseFloat(netBalance)
      },
      categoryTotals: categoryTotals.map(ct => ({
        category: ct.category,
        type: ct.type,
        total: parseFloat(ct.dataValues.total)
      })),
      recentActivity,
      monthlyTrends: monthlyTrends.map(mt => ({
        month: mt.dataValues.month,
        type: mt.type,
        total: parseFloat(mt.dataValues.total)
      }))
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;