import Order from "../models/Order.js";
import Product from "../models/Product.js";
import User from "../models/User.js";


// /api/order/cod
export const placeOrderCOD = async (req,res) => {
    try {
        const userId= req.userId;
        const{items, address}= req.body;
        if(!address || items.length===0){
            return res.json({success:false,message:"invalid data"})
        }
        let amount=await items.reduce(async(acc,item)=>{
            const product= await Product.findById(item.product);
            return (await acc)+product.offerPrice*item.quantity;
        },0)

        await Order.create({
            userId,
            items,
            amount,
            address,
            paymentType: "COD",
        });

        return res.json({success:true, message:"order placed successfully"});
    } catch (error) {
        return res.json({success: false, message:error.message});
    }
}

// /api/order/user
export const getUserOrders= async (req,res) => {
    try {
        const userId= req.userId;
        const orders= await Order.find({
            userId,
            $or: [{paymentType:"COD"},{isPaid: true}]
        }).populate("items.product address").sort({createdAt: -1});
        res.json({success:true, orders});
    } catch (error) {
        res.json({success: false, message:error.message});
    }
    
}

// api/order/seller
export const getAllOrders= async (req,res) => {
    try {
        const orders= await Order.find({
            $or: [{paymentType:"COD"},{isPaid: true}]
        }).populate("items.product address").sort({createdAt: -1});
        res.json({success:true, orders});
    } catch (error) {
        res.json({success: false, message:error.message});
    }
    
}

export const placeOnlineOrder = async (req, res) => {
  try {
    const userId = req.userId; 
    const { items, address, paymentId } = req.body;

    if (!items || items.length === 0) {
      return res.json({ success: false, message: "No items in order" });
    }

    if (!address) {
      return res.json({ success: false, message: "Address required" });
    }

    let amount = 0;
    for (const item of items) {
      const product = await Product.findById(item.product);
      if (!product) {
        return res.json({ success: false, message: "Product not found" });
      }
      amount += product.offerPrice * item.quantity;
    }

    const order = await Order.create({
      userId,                 
      items,
      amount,               
      address,              
      paymentType: "ONLINE", 
      isPaid: true,
      paymentStatus: "PAID",
      paymentId
    });

    // reduce stock
    for (const item of items) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: { stock: -item.quantity }
      });
    }

    // clear cart
    await User.findByIdAndUpdate(userId, { cartItems: {} });

    return res.json({
      success: true,
      message: "Online order placed successfully",
      order
    });

  } catch (error) {
    console.error("ORDER SAVE ERROR:", error);
    return res.json({ success: false, message: error.message });
  }
};
