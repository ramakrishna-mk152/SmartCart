import express from 'express';
import authUser from '../middlewares/authUser.js';
import { createRazorpayOrder, verifyPayment } from '../controllers/paymentController.js';

const paymentRouter = express.Router();

paymentRouter.post("/razorpay/order", authUser, createRazorpayOrder);
paymentRouter.post("/razorpay/verify", authUser, verifyPayment);

export default paymentRouter;