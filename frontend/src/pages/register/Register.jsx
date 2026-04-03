import React, { useState } from "react";
import axios from "axios";

function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("CLIENTE"); // valor por defecto
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post("http://localhost:3000/register", {
        name,
        email,
        password,
        role,
      });

      setMessage("Usuario registrado con éxito ✅");
      setError("");
      setTimeout(() => {
        window.location.href = "/"; // redirige al login
      }, 1500);
    } catch (err) {
      setError("Error al registrar el usuario ❌");
      setMessage("");
    }
  };

  return (
    <div
      className="flex justify-center items-center min-h-screen w-screen bg-center bg-no-repeat bg-fixed"
      style={{
        backgroundImage: "url('/af-logo.jpeg')",
        backgroundSize: "contain",
        backgroundColor: "#000",
      }}
    >
      <div
        className="bg-white bg-opacity-95 p-10 rounded-2xl shadow-2xl w-[400px] text-center fixed"
        style={{
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
        }}
      >
        <h2 className="text-3xl font-bold text-gray-800 mb-6">
          Registrarse
        </h2>

        {message && <p className="text-green-600 mb-3">{message}</p>}
        {error && <p className="text-red-500 mb-3">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="text-left">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Nombre
            </label>
            <input
              type="text"
              placeholder="Tu nombre"
              className="w-full border border-gray-300 rounded-lg px-4 py-3 text-lg focus:ring-2 focus:ring-blue-500 outline-none"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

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
            Registrarse
          </button>
        </form>

        <p className="mt-4 text-gray-600 text-sm">
          ¿Ya tenés cuenta?{" "}
          <a href="/" className="text-blue-600 font-semibold hover:underline">
            Iniciar sesión
          </a>
        </p>
      </div>
    </div>
  );
}

export default Register;
