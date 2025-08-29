import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster } from 'react-hot-toast'
import './App.css'

import { Token } from '@/lib/api/http';
import Login from '@/pages/Login';
import Users from '@/pages/Users';
import Products from '@/pages/Products';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { 
      staleTime: 30000,
      retry: (failureCount, error) => {
        // Don't retry on 401 errors
        if (error && typeof error === 'object' && 'response' in error) {
          const response = (error as any).response;
          if (response?.status === 401) return false;
        }
        return failureCount < 3;
      }
    },
  },
})

// Protected route component
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = !!Token.get();
  
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  
  return <>{children}</>;
}

// Public route component (redirect if authenticated)
function PublicRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = !!Token.get();
  
  if (isAuthenticated) {
    return <Navigate to="/users" replace />;
  }
  
  return <>{children}</>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Toaster 
        position="top-center"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#333',
            color: '#fff',
          },
          iconTheme: {
            primary: '#fff',
            secondary: '#333',
          },
          success: {
            iconTheme: {
              primary: '#fff',
              secondary: '#22c55e',
            },
            style: {
              background: '#22c55e',
            },
          },
          error: {
            iconTheme: {
              primary: '#fff',
              secondary: '#ef4444',
            },
            style: {
              background: '#ef4444',
            },
          },
        }}
      />
      <BrowserRouter>
        <Routes>
          <Route 
            path="/login" 
            element={
              <PublicRoute>
                <Login />
              </PublicRoute>
            } 
          />
          <Route 
            path="/users" 
            element={
              <ProtectedRoute>
                <Users />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/products" 
            element={
              <ProtectedRoute>
                <Products />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/" 
            element={<Navigate to="/users" replace />} 
          />
          <Route 
            path="*" 
            element={<Navigate to="/users" replace />} 
          />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
