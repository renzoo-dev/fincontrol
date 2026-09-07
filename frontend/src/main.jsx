import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { AuthProvider } from '@/auth/AuthContext';
import router from '@/routes';
import './index.css';

// AuthProvider por fora do RouterProvider: o bootstrap da sessão precisa já estar
// em andamento quando a primeira rota for avaliada, senão o ProtectedRoute
// decidiria com o estado ainda vazio.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
);
