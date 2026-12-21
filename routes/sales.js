const express = require('express');
const auth = require('../middleware/auth');
const Product = require('../models/Product');
const Sale = require('../models/Sale');
const router = express.Router();

router.post('/', auth, async (req, res) => {
  try {
    const { productId, quantity } = req.body;
    const product = await Product.findById(productId);
    if (!product || product.quantity < quantity) {
      return res.status(400).json({ msg: 'Insufficient stock' });
    }

    product.quantity -= quantity;
    await product.save();

    const sale = new Sale({ product: productId, quantity, totalPrice: product.price * quantity, user: req.user.id });
    await sale.save();

    res.json({ sale, product });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

router.get('/', auth, async (req, res) => {
  try {
    const sales = await Sale.find().populate('product', 'name sku price').sort({ createdAt: -1 }).limit(50);
    res.json(sales);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router;
