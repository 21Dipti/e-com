const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());
app.use('/images', express.static('public/images'));

// Connect MongoDB
mongoose.connect("mongodb://127.0.0.1:27017/vibe_cart", { useNewUrlParser: true, useUnifiedTopology: true });

// Models
const ProductSchema = new mongoose.Schema({
    name: String,
    description: String,
    imageUrl: String,
    originalPrice: Number,
    price: Number
});

const CartItemSchema = new mongoose.Schema({
    productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
    qty: Number
});

const Product = mongoose.model("Product", ProductSchema);
const CartItem = mongoose.model("CartItem", CartItemSchema);

// Seed products
app.get("/api/products", async (req, res) => {
    let products = await Product.find();
    if (products.length === 0) {
        products = await Product.insertMany([
            {
                name: "Sneakers",
                description: "Comfortable and stylish sneakers",
                imageUrl: "/images/Nike-HyperAdapt-December-17th.jpg",
                originalPrice: 3000,
                price: 2500
            },
            {
                name: "T-shirt",
                description: "Cotton casual t-shirt",
                imageUrl: "",
                originalPrice: 600,
                price: 500
            },
            {
                name: "Backpack",
                description: "Durable backpack for daily use",
                imageUrl: "",
                originalPrice: 1500,
                price: 1200
            },
            {
                name: "Watch",
                description: "Water-resistant wrist watch",
                imageUrl: "",
                originalPrice: 4000,
                price: 3200
            },
            {
                name: "Hat",
                description: "Sun protection hat",
                imageUrl: "",
                originalPrice: 500,
                price: 400
            }
        ]);
    }

    res.json(products);
});

// Add a product to the cart
app.post("/api/cart", async (req, res) => {
    try {
        console.log("🛒 Incoming /api/cart body:", req.body);

        if (!req.body || !req.body.productId) {
            return res.status(400).json({
                error: "Missing productId or qty. Received:",
                body: req.body
            });
        }

        const { productId, qty } = req.body;
        const product = await Product.findById(productId);

        if (!product) return res.status(404).json({ error: "Product not found" });

        let cartItem = await CartItem.findOne({ productId });
        if (cartItem) {
            cartItem.qty += qty;
            await cartItem.save();
        } else {
            cartItem = new CartItem({ productId, qty });
            await cartItem.save();
        }

        res.status(200).json({ message: "Product added to cart successfully", cartItem });
    } catch (err) {
        console.error("Cart API error:", err);
        res.status(500).json({ error: "Server error" });
    }
});

// Remove from cart
app.delete("/api/cart/product/:productId", async (req, res) => {
    try {
        const { productId } = req.params;

        const deletedItem = await CartItem.findOneAndDelete({ productId });

        if (!deletedItem) {
            return res.status(404).json({ error: "Product not found in cart" });
        }

        res.json({ message: "Product removed from cart", deletedItem });
    } catch (error) {
        console.error("Error deleting product from cart:", error);
        res.status(500).json({ error: "Server error while deleting product" });
    }
});

// Get cart items
app.get("/api/cart", async (req, res) => {
    try {
        const cartItems = await CartItem.find()
            .populate("productId") 
            .lean();

        const formattedCart = cartItems.map(item => ({
            _id: item._id,
            qty: item.qty,
            product: {
                _id: item.productId._id,
                name: item.productId.name,
                description: item.productId.description,
                price: item.productId.price,
                originalPrice: item.productId.originalPrice,
                imageUrl: item.productId.imageUrl
            },
            total: item.qty * item.productId.price
        }));

        res.json(formattedCart);
    } catch (error) {
        console.error("Error fetching cart items:", error);
        res.status(500).json({ error: "Server error while fetching cart items" });
    }
});

// Checkout endpoint
app.post("/api/checkout", async (req, res) => {
  const { cartItems, customer } = req.body;
  const total = cartItems.reduce((sum, item) => sum + item.productId.price * item.qty, 0);

  const receipt = {
    total,
    timestamp: new Date(),
    items: cartItems,
    customer, 
  };

  await CartItem.deleteMany();

  res.json(receipt);
});


app.listen(5000, () => console.log("Backend running on port 5000"));
