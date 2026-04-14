import React from "react";
import { assets } from "../assets/assets";

const Footer = () => {
    return (
        <footer className="w-full bg-white text-gray-800">
            <div className="max-w-7xl mx-auto px-6 py-16 flex flex-col items-center">
                

                <div className="flex items-center space-x-3 mb-6">
                    <img 
                        alt="logo"
                        className="h-20"
                        src={assets.footer_logo}
                    />
                </div>


                <p className="text-center max-w-xl text-sm leading-relaxed">
                    Experience grocery shopping reimagined — AI-powered, effortless, and convenient.
From smart recommendations to instant cart building, everything is designed to make your routine simpler and stress-free.
                </p>
            </div>


            <div className="border-t border-slate-200">
                <div className="max-w-7xl mx-auto px-6 py-6 text-center text-sm">
                    Made with ❤️ by Ramakrishna
                </div>
            </div>
        </footer>
    );
};

export default Footer;