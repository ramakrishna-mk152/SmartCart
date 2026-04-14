import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    name: {type: String, required: true},
    email: {type: String, required: true, unique: true},
    password: {type: String, required: true},
    cartItems: {type: Object, default:{}}
},{minimize:false}) //minimize false so that a user is created with empty cartitems

const User=mongoose.models.user || mongoose.model('user', userSchema) //if model is available it will use it otherwise create a new schema

export default User