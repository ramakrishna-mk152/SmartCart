import { useContext,createContext,useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { dummyProducts } from '../assets/assets';
import toast from 'react-hot-toast';
import axios from "axios"


axios.defaults.withCredentials= true;
axios.defaults.baseURL= import.meta.env.VITE_BACKEND_URL;

export const AppContext = createContext();

export const AppContextProvider=({children})=>{

    const currency = import.meta.env.VITE_CURRENCY;

    const navigate=useNavigate();
    const [user,setUser]=useState(null)
    const [isSeller,setIsSeller]=useState(false)
    const [showUserLogin,setShowUserLogin]=useState(false)
    const [products,setProducts]=useState([])

    const [cartItems,setCartItems]=useState({})
    const [searchQuery,setSearchQuery]=useState({})

    const fetchSeller= async()=>{//checks if seller is logged in or not
        try {
          const {data}= await axios.get('/api/seller/is-auth');
          if(data.success){
            setIsSeller(true);
          }else{
            setIsSeller(false);
          }
        } catch (error) {
          setIsSeller(false);
        }
    }

    const fetchUser= async () => {
      try {
        const {data}= await axios.get('/api/user/is-auth');
        if(data.success){
          setUser(data.user)
          setCartItems(data.user.cartItems)
        }
      } catch (error) {
        setUser(null)
      }
    }

    const fetchProducts=async()=>{
        try {
          const {data}= await axios.get('/api/product/list')
          if(data.success){
            setProducts(data.products)
          }else{
            toast.error(data.message)
          }
        } catch (error) {
          toast.error(error.message)
        }
    }
    

    const addToCart = (itemId) => {
  setCartItems((prev) => {
    const cartData = structuredClone(prev || {});
    cartData[itemId] = (cartData[itemId] ?? 0) + 1;
    return cartData;
  });
  toast.success("Item added to cart");
};

    const updateCartItem = (itemId, quantity) => {
  setCartItems((prev) => {
    const cartData = structuredClone(prev || {});
    if (quantity <= 0) {
      delete cartData[itemId];
    } else {
      cartData[itemId] = quantity;
    }
    return cartData;
  });
  toast.success("Cart updated successfully");
};


    const removeFromCart = (itemId) => {
  setCartItems((prev) => {
    const cartData = structuredClone(prev || {});
    if (!cartData[itemId]) return cartData;
    cartData[itemId] = cartData[itemId] - 1;
    if (cartData[itemId] <= 0) delete cartData[itemId];
    return cartData;
  });
  toast.success("Item removed from cart");
};

    const getCartCount=()=>{
        let totalCount=0;
        for(const item in cartItems){
            totalCount+=cartItems[item];   
        }
        return totalCount;
    }
    
    const getCartAmount=()=>{
        let totalAmount=0;
        for(const items in cartItems){
            let itemInfo=products.find((product)=>product._id===items);   
            if(cartItems[items]>0){
                totalAmount+= itemInfo.offerPrice * cartItems[items];
            }
        }
        return Math.floor(totalAmount*100)/100;
    }


    useEffect(()=>{
        fetchUser()
        fetchSeller()
        fetchProducts()
        
        
    },[])
    useEffect(()=>{
        const updateCart= async()=>{
          try {
            const {data}= await axios.post('/api/cart/update', {cartItems})
            if(!data.success){
              toast.error(data.message)
            }
          } catch (error) {
            toast.error(error.message)
          }
        }

        if(user){
          updateCart()
        }
    },[cartItems,user])

    const value={navigate,user,setUser,setIsSeller,
        isSeller,showUserLogin,setShowUserLogin,products,cartItems,
        currency, addToCart, updateCartItem,removeFromCart, searchQuery,setSearchQuery
        ,getCartCount,getCartAmount, axios, fetchProducts, setCartItems}
    return <AppContext.Provider value={value}>
        {children}
    </AppContext.Provider>

}

export const useAppContext=()=>{
    return useContext(AppContext)
}