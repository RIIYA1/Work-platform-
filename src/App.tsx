import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { authService } from './lib/auth';
import Header from './components/Layout/Header';
import Footer from './components/Layout/Footer';
import HomePage from './components/Home/HomePage';
import SignupForm from './components/Auth/SignupForm';
import LoginForm from './components/Auth/LoginForm';
import UserDashboard from './components/Dashboard/UserDashboard';
import WorkerDashboard from './components/Dashboard/WorkerDashboard';
import ProtectedRoute from './components/ProtectedRoute';

function App() {
  const currentUser = authService.getCurrentUser();

  return (
    <Router>
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route 
              path="/signup" 
              element={<SignupForm />}
            />
            <Route 
              path="/login" 
              element={<LoginForm />}
            />
            <Route 
              path="/user-dashboard" 
              element={
                <ProtectedRoute userType="user">
                  <UserDashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/worker-dashboard" 
              element={
                <ProtectedRoute userType="worker">
                  <WorkerDashboard />
                </ProtectedRoute>
              } 
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </Router>
  );
}

export default App;