// routes/orders.js
const express = require('express');
const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');

const router = express.Router();

// Helper: calculate total price
async function calculateTotalPrice(items) {
  const ids = items.map(i => i.menuItem);

  const menuItems = await MenuItem.find({ _id: { $in: ids } });

  let priceMap = {};
  menuItems.forEach(item => {
    priceMap[item._id] = item.price;
  });

  let total = 0;

  for (let item of items) {
    if (!priceMap[item.menuItem]) {
      throw new Error("Invalid MenuItem ID");
    }
    total += priceMap[item.menuItem] * item.quantity;
  }

  return total;
}


// Place order
router.post('/', async (req, res) => {
  try {
    const { student, items } = req.body;

    if (!student || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "Invalid data" });
    }

    const totalPrice = await calculateTotalPrice(items);

    const order = new Order({
      student,
      items,
      totalPrice
    });

    const saved = await order.save();

    const populated = await Order.findById(saved._id)
      .populate('student')
      .populate('items.menuItem');

    res.status(201).json(populated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});


// List orders (with pagination support)
router.get('/', async (req, res) => {
  try {
    let page = parseInt(req.query.page) || 1;
    let limit = parseInt(req.query.limit) || 5;

    let skip = (page - 1) * limit;

    const orders = await Order.find()
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 })
      .populate('student')
      .populate('items.menuItem');

    const total = await Order.countDocuments();

    res.json({
      total,
      page,
      pages: Math.ceil(total / limit),
      orders
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// get order by ID
router.get('/:id', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('student')
      .populate('items.menuItem');

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json(order);

  } catch (err) {
    console.error(err.message);
    res.status(400).json({ error: 'Invalid order ID' });
  }
});

// Update order status
router.patch('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;

    const allowedStatus = [
      'PLACED',
      'PREPARING',
      'DELIVERED',
      'CANCELLED'
    ];

    if (!allowedStatus.includes(status)) {
      return res.status(400).json({ error: 'Invalid status value' });
    }

    const updated = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    )
      .populate('student')
      .populate('items.menuItem');

    if (!updated) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json(updated);

  } catch (err) {
    console.error(err.message);
    res.status(400).json({ error: err.message });
  }
});

// Delete Order
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Order.findByIdAndDelete(req.params.id);

    if (!deleted) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json({ message: 'Order deleted successfully' });

  } catch (err) {
    console.error(err.message);
    res.status(400).json({ error: 'Invalid order ID' });
  }
});

module.exports = router;