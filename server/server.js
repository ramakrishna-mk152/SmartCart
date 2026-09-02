import cookieParser from 'cookie-parser';
import express from 'express'
import cors from 'cors'
import connectDB from './configs/db.js';
import 'dotenv/config'
import userRouter from './routes/userRoute.js';
import sellerRouter from './routes/sellerRoute.js';
import connectCloudinary from './configs/cloudinary.js';
import productRouter from './routes/productRoute.js';
import cartRouter from './routes/cartRoute.js';
import addressRouter from './routes/addressRoute.js';
import orderRouter from './routes/orderRoute.js';
import aiRouter from './routes/ai-ingredients.js';
import paymentRouter from './routes/paymentRoute.js';

const app=express();
const port= process.env.PORT || 4000;

await connectDB()
await connectCloudinary()

const allowedOrigins=['http://localhost:5173','https://smartcart-mdznno68b-rk-7edb.vercel.app']//multiple origins allowed

//middleware config

app.use(express.json());
app.use(cookieParser());
app.use(cors({origin: allowedOrigins, credentials: true}))

app.get('/',(req,res)=> res.send("API is working"));
app.use('/api/user', userRouter)
app.use('/api/seller', sellerRouter)
app.use('/api/product', productRouter)
app.use('/api/cart',cartRouter)
app.use('/api/address',addressRouter)
app.use('/api/order',orderRouter)
app.use('/api/ai', aiRouter)
app.use('/api/payment', paymentRouter)


app.listen(port,()=>{
    console.log(`server is running on http://localhost:${port}`);
    
})