
import React from 'react';
import { Route, Routes, BrowserRouter as Router } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext.jsx';
import ScrollToTop from '@/components/ScrollToTop.jsx';
import SmartCommandHub from '@/pages/SmartCommandHub.jsx';
import HermesDashboard from '@/pages/HermesDashboard.jsx';
import { Toaster } from '@/components/ui/toaster.jsx';

function App() {
    return (
        <AuthProvider>
            <Router>
                <ScrollToTop />
                <Routes>
                    <Route path="/" element={<SmartCommandHub />} />
                    <Route path="/dashboard" element={<HermesDashboard />} />
                </Routes>
                <Toaster />
            </Router>
        </AuthProvider>
    );
}

export default App;
