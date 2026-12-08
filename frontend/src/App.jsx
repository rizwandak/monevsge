import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import SmoothScrollProvider from './components/SmoothScrollProvider';
import AppRoutes from './routes/AppRoutes';

export default function App() {
  return (
    <BrowserRouter>
      <SmoothScrollProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </SmoothScrollProvider>
    </BrowserRouter>
  );
}
