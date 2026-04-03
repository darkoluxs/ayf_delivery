import React, { useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post("http://localhost:3000/login", { email, password });

      // Guardamos token y usuario en localStorage
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.usuario));

      // 🧩 Acá va la lógica del rol
      const role = res.data.usuario.role;

      if (role === "ADMIN") {
        window.location.href = "/admin/dashboard";
      } else if (role === "CLIENTE") {
        window.location.href = "/cliente/home";
      } else {
        // Si por alguna razón no hay rol, por seguridad redirige al login
        setError("Rol no reconocido, contacte al administrador");
        localStorage.clear();
      }

    } catch (err) {
      setError("Credenciales incorrectas");
    }
  };

  return (
    <div
      className="flex justify-center items-center min-h-screen w-screen bg-cover bg-center bg-no-repeat"
      style={{
        backgroundImage: "url('/af-logo.jpeg')",
        backgroundSize: "contain",
        backgroundColor: "#000",
      }}
    >
      <div className="bg-white bg-opacity-95 p-10 rounded-2xl shadow-2xl w-[90%] max-w-lg sm:max-w-md text-center">
        <h2 className="text-3xl font-bold text-gray-800 mb-6">
          Iniciar sesión
        </h2>

        {error && <p className="text-red-500 mb-3">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="text-left">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email
            </label>
            <input
              type="email"
              placeholder="tuemail@ejemplo.com"
              className="w-full border border-gray-300 rounded-lg px-4 py-3 text-lg focus:ring-2 focus:ring-blue-500 outline-none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="text-left">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Contraseña
            </label>
            <input
              type="password"
              placeholder="********"
              className="w-full border border-gray-300 rounded-lg px-4 py-3 text-lg focus:ring-2 focus:ring-blue-500 outline-none"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="w-full bg-blue-600 text-white text-lg font-semibold py-3 rounded-lg hover:bg-blue-700 transition duration-200"
          >
            Entrar
          </button>
        </form>

        <p className="mt-4 text-gray-600 text-sm">
          ¿No tenés cuenta?{" "}
          <Link to="/register" className="text-blue-600 font-semibold hover:underline">
            Registrate acá
          </Link>
        </p>
      </div>
    </div>
  );
}

export default Login;
