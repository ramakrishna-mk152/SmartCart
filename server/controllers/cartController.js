
import User from "../models/User.js"

// /api/cart/update


export const updateCart = async(req,res)=>{
    try {
        const userId=req.userId
        const {cartItems} = req.body
        await User.findByIdAndUpdate(userId,{cartItems})
        res.json({success:true, message:"cart updated"})
    } catch (error) {
        console.log(error.message);
        res.json({success: false, message:error.message})
    }
}

// /api/cart


export const getCart = async (req, res) => {
    try {
        const userId = req.userId;

        if (!userId) {
            return res.json({ success: false, message: "Unauthorized" });
        }

        const user = await User.findById(userId).select("cartItems");

        res.json({
            success: true,
            cartItems: user?.cartItems || {}
        });

    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};