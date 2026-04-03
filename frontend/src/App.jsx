import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/login/Login.jsx";
import AdminDashboard from "./pages/admin/AdminDashboard.jsx";
import Home from "./pages/home/Home.jsx";

function App() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  return (
    <BrowserRouter>
      <Routes>

        {/* HOME CLIENTE */}
        <Route path="/" element={<Home />} />

        {/* LOGIN */}
        <Route
          path="/login"
          element={!user?.name ? <Login /> : <Navigate to="/admin" />}
        />

        {/* ADMIN */}
        <Route
          path="/admin"
          element={user?.name ? <AdminDashboard /> : <Navigate to="/login" />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;