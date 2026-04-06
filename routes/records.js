const express = require('express');
const { Op } = require('sequelize');
const FinancialRecord = require('../models/FinancialRecord');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');

const router = express.Router();

// Get records with filtering
router.get('/', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10, type, category, startDate, endDate } = req.query;
    const offset = (page - 1) * limit;
    
    let where = {};
    
    // Role-based filtering
    if (req.user.role === 'viewer') {
      // Viewers can only see their own records
      where.userId = req.user.id;
    } else if (req.user.role === 'analyst') {
      // Analysts can see all records
    } else if (req.user.role === 'admin') {
      // Admins can see all records
    }
    
    // Apply filters
    if (type) where.type = type;
    if (category) where.category = { [Op.iLike]: `%${category}%` };
    if (startDate && endDate) {
      where.date = { [Op.between]: [new Date(startDate), new Date(endDate)] };
    }
    
    const records = await FinancialRecord.findAndCountAll({
      where,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['date', 'DESC']]
    });
    
    res.json({
      records: records.rows,
      total: records.count,
      page: parseInt(page),
      pages: Math.ceil(records.count / limit)
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get single record
router.get('/:id', auth, async (req, res) => {
  try {
    const record = await FinancialRecord.findByPk(req.params.id);
    
    if (!record) {
      return res.status(404).json({ message: 'Record not found' });
    }
    
    // Check permissions
    if (req.user.role === 'viewer' && record.userId !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    res.json(record);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Create record
router.post('/', auth, roleCheck('analyst', 'admin'), async (req, res) => {
  try {
    const { amount, type, category, date, notes } = req.body;
    
    const record = await FinancialRecord.create({
      userId: req.user.id,
      amount,
      type,
      category,
      date: date || new Date(),
      notes
    });
    
    res.status(201).json(record);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update record
router.put('/:id', auth, roleCheck('analyst', 'admin'), async (req, res) => {
  try {
    const { amount, type, category, date, notes } = req.body;
    
    const record = await FinancialRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({ message: 'Record not found' });
    }
    
    // Check ownership for analysts
    if (req.user.role === 'analyst' && record.userId !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    await record.update({ amount, type, category, date, notes });
    
    res.json(record);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete record
router.delete('/:id', auth, roleCheck('admin'), async (req, res) => {
  try {
    const record = await FinancialRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({ message: 'Record not found' });
    }
    
    await record.destroy();
    res.json({ message: 'Record deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;