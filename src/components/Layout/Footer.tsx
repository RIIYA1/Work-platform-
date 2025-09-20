import React from 'react';
import { Users, Mail, Phone, MapPin } from 'lucide-react';

const Footer: React.FC = () => {
  return (
    <footer className="bg-black bg-opacity-60 backdrop-blur-lg text-white border-t border-purple-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center space-x-2 mb-4">
              <div className="bg-gradient-to-r from-violet-600 to-purple-600 p-2 rounded-lg">
                <Users className="h-6 w-6 text-white" />
              </div>
              <span className="text-xl font-bold">WorkerConnect</span>
            </div>
            <p className="text-purple-200 mb-4 max-w-md">
              Connecting skilled workers with customers in need of quality services. 
              Find trusted professionals for all your home and business needs.
            </p>
            <div className="flex space-x-4">
              <div className="flex items-center space-x-2 text-purple-200">
                <Mail className="h-4 w-4" />
                <span>contact@workerconnect.com</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-semibold mb-4 text-white">Services</h3>
            <ul className="space-y-2 text-purple-200">
              <li>AC Technician</li>
              <li>Plumber</li>
              <li>Electrician</li>
              <li>Carpenter</li>
              <li>Car Mechanic</li>
              <li>And More...</li>
            </ul>
          </div>

          <div>
            <h3 className="text-lg font-semibold mb-4 text-white">Quick Links</h3>
            <ul className="space-y-2 text-purple-200">
              <li><a href="/about" className="hover:text-violet-300 transition-colors">About Us</a></li>
              <li><a href="/signup" className="hover:text-violet-300 transition-colors">Sign Up</a></li>
              <li><a href="/login" className="hover:text-violet-300 transition-colors">Login</a></li>
              <li><a href="/contact" className="hover:text-violet-300 transition-colors">Contact</a></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-purple-700 mt-8 pt-8 text-center text-purple-300">
          <p>&copy; 2025 WorkerConnect. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;