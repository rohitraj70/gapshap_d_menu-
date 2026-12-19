import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { FavoritesProvider } from "./context/FavoritesContext";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import ProtectedRoute from "./components/ProtectedRoute";

import Home from "./pages/Home";
import FoodDetails from "./pages/FoodDetails";
import FavoritesList from "./pages/FavoritesList";
import Login from "./pages/admin/Login";
import MenuItems from "./pages/admin/MenuItems";
import AdminSettings from "./pages/admin/Settings";

function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <FavoritesProvider>
          <BrowserRouter>
            <Routes>
            {/* Customer routes */}
            <Route path="/" element={<Home />} />
            <Route path="/food/:id" element={<FoodDetails />} />
            <Route path="/favorites" element={<FavoritesList />} />

            {/* Admin routes */}
            <Route path="/admin/login" element={<Login />} />
            <Route path="/admin" element={<Navigate to="/admin/menu" replace />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/admin/menu" element={<MenuItems />} />
              <Route path="/admin/settings" element={<AdminSettings />} />
            </Route>
            <Route path="/admin/*" element={<Navigate to="/admin/menu" replace />} />

            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </FavoritesProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}

export default App;
