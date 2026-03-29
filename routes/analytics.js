// routes/analytics.js
const express = require('express');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const router = express.Router();

// Total Amount Spent by a Student
router.get('/total-spent/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({ error: "Invalid student ID" });
    }

    const result = await Order.aggregate([
      {
        $match: {
          student: new mongoose.Types.ObjectId(studentId)
        }
      },
      {
        $group: {
          _id: "$student",
          totalSpent: { $sum: "$totalPrice" }
        }
      }
    ]);

    res.json({
      studentId,
      totalSpent: result.length > 0 ? result[0].totalSpent : 0
    });

  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
});


// Top Selling Menu Items
router.get('/top-menu-items', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 5;

    const result = await Order.aggregate([
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.menuItem",
          totalQuantity: { $sum: "$items.quantity" }
        }
      },
      { $sort: { totalQuantity: -1 } },
      { $limit: limit }
    ]);

    // Populate menu item details manually
    const populatedResults = await Promise.all(
      result.map(async (item) => {
        const menuItem = await MenuItem.findById(item._id);
        return {
          menuItem,
          totalQuantity: item.totalQuantity
        };
      })
    );

    res.json(populatedResults);

  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
});

// Daily Order Counts
router.get('/daily-orders', async (req, res) => {
  try {
    const result = await Order.aggregate([
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$createdAt" }
          },
          orderCount: { $sum: 1 }
        }
      },
      { $sort: { "_id": 1 } }
    ]);

    // Format response
    const formatted = result.map(item => ({
      date: item._id,
      orderCount: item.orderCount
    }));

    res.json(formatted);

  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;