import { useEffect, useMemo, useState } from "react";
import { Flame, Trash2 } from "lucide-react";

const CATEGORIES = ["Ensaladas", "Pizzas", "Tartas", "Sandwiches", "Otros"];

function AdminDashboard() {
  const [productos, setProductos] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [publications, setPublications] = useState([]);
  const [nombre, setNombre] = useState("");
  const [precio, setPrecio] = useState("");
  const [categoria, setCategoria] = useState("Ensaladas");
  const [imagen, setImagen] = useState(null);
  const [flyer, setFlyer] = useState(null);
  const [publicationTitle, setPublicationTitle] = useState("Menu destacado");
  const [publicationCategory, setPublicationCategory] = useState("Ensaladas");
  const [loadingCreate, setLoadingCreate] = useState(false);
  const [loadingPublication, setLoadingPublication] = useState(false);

  const fetchProductos = async () => {
    try {
      const res = await fetch("http://localhost:3000/api/products");
      const data = await res.json();
      setProductos(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error cargando productos:", err);
    }
  };

  const fetchPedidos = async () => {
    try {
      const res = await fetch("http://localhost:3000/api/orders");
      const data = await res.json();
      setPedidos(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error cargando pedidos:", err);
    }
  };

  const fetchPublication = async () => {
    try {
      const res = await fetch("http://localhost:3000/api/publication");
      const data = await res.json();
      if (Array.isArray(data)) {
        setPublications(data);
        const current = data.find((p) => p.activa) || data[0];
        if (current) {
          setPublicationTitle(current.titulo || "Menu destacado");
          setPublicationCategory(current.categoria || "Ensaladas");
        }
      }
    } catch (err) {
      console.error("Error cargando publicacion:", err);
    }
  };

  useEffect(() => {
    fetchProductos();
    fetchPedidos();
    fetchPublication();
  }, []);

  const categoryProductsCount = useMemo(
    () => productos.filter((p) => (p.categoria || "Otros") === publicationCategory).length,
    [productos, publicationCategory]
  );

  const eliminarProducto = async (id) => {
    if (!confirm("¿Estás seguro de eliminar este producto?")) return;
    try {
      const res = await fetch(`http://localhost:3000/api/products/${id}`, { method: "DELETE" });
      if (res.ok) {
        setProductos((prev) => prev.filter((p) => p.id !== id));
      }
    } catch (error) {
      console.error(error);
    }
  };

  const crearProducto = async () => {
    if (!nombre.trim() || !precio) return alert("Completá nombre y precio");
    const formData = new FormData();
    formData.append("nombre", nombre.trim());
    formData.append("precio", precio);
    formData.append("categoria", categoria);
    if (imagen) formData.append("imagen", imagen);

    setLoadingCreate(true);
    try {
      const res = await fetch("http://localhost:3000/api/products", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "No se pudo crear");
      setProductos((prev) => [data, ...prev]);
      setNombre("");
      setPrecio("");
      setCategoria("Ensaladas");
      setImagen(null);
    } catch (error) {
      alert(error.message);
    } finally {
      setLoadingCreate(false);
    }
  };

  const guardarPublicacion = async () => {
    const formData = new FormData();
    formData.append("titulo", publicationTitle);
    formData.append("categoria", publicationCategory);
    if (flyer) formData.append("flyer", flyer);
    setLoadingPublication(true);
    try {
      const res = await fetch("http://localhost:3000/api/publication", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "No se pudo guardar");
      await fetchPublication();
      alert("✅ Publicacion guardada");
    } catch (error) {
      alert(error.message);
    } finally {
      setLoadingPublication(false);
    }
  };

  const activarPublicacion = async (id) => {
    await fetch(`http://localhost:3000/api/publication/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activa: true }),
    });
    fetchPublication();
  };

  const eliminarPublicacion = async (id) => {
    if (!confirm("¿Eliminar este flyer/publicacion?")) return;
    await fetch(`http://localhost:3000/api/publication/${id}`, { method: "DELETE" });
    fetchPublication();
  };

  const actualizarEstadoPedido = async (orderId, status) => {
    try {
      await fetch(`http://localhost:3000/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      fetchPedidos();
    } catch (error) {
      console.error(error);
    }
  };

  const cancelarPedido = async (orderId) => {
    if (!confirm("¿Seguro que querés cancelar este pedido?")) return;
    try {
      await fetch(`http://localhost:3000/api/orders/${orderId}/cancel`, { method: "PATCH" });
      fetchPedidos();
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex items-center gap-4">
          <Flame className="w-12 h-12 text-orange-500" />
          <h1 className="text-4xl font-bold">Admin Dashboard</h1>
        </div>

        <section className="bg-white rounded-3xl p-6 shadow">
          <h2 className="text-2xl font-semibold mb-4">Publicacion (Flyer)</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <input value={publicationTitle} onChange={(e) => setPublicationTitle(e.target.value)} className="border rounded-xl px-4 py-3" />
            <select value={publicationCategory} onChange={(e) => setPublicationCategory(e.target.value)} className="border rounded-xl px-4 py-3">
              {CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <input type="file" accept="image/*" onChange={(e) => setFlyer(e.target.files?.[0] || null)} className="border rounded-xl px-4 py-2" />
            <button onClick={guardarPublicacion} disabled={loadingPublication} className="bg-orange-600 text-white px-6 py-3 rounded-xl disabled:opacity-60">
              {loadingPublication ? "Guardando..." : "Guardar publicacion"}
            </button>
          </div>
          <p className="text-sm text-gray-600 mt-3">
            Productos vinculados automaticamente por categoria: <b>{publicationCategory}</b> ({categoryProductsCount})
          </p>
        </section>

        <section className="bg-white rounded-3xl p-6 shadow">
          <h2 className="text-2xl font-semibold mb-4">Flyers/Publicaciones</h2>
          <div className="overflow-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left border-b">
                  <th className="py-2">Titulo</th>
                  <th>Categoria</th>
                  <th>Actualizado</th>
                  <th>Activa</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {publications.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-5 text-center text-gray-500">
                      Todavia no hay publicaciones guardadas.
                    </td>
                  </tr>
                ) : (
                  publications.map((pub) => (
                    <tr key={pub.id} className="border-b">
                      <td className="py-2">{pub.titulo}</td>
                      <td>{pub.categoria || "-"}</td>
                      <td>{new Date(pub.updatedAt).toLocaleString("es-AR")}</td>
                      <td>{pub.activa ? "Si" : "No"}</td>
                      <td className="flex gap-2 py-2">
                        {!pub.activa && (
                          <button onClick={() => activarPublicacion(pub.id)} className="bg-emerald-600 text-white px-3 py-1 rounded-lg text-xs">
                            Activar
                          </button>
                        )}
                        <button onClick={() => eliminarPublicacion(pub.id)} className="bg-red-500 text-white px-3 py-1 rounded-lg text-xs">
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white rounded-3xl p-6 shadow">
          <h2 className="text-2xl font-semibold mb-4">Crear producto individual</h2>
          <div className="flex gap-3 flex-wrap">
            <input type="text" placeholder="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} className="flex-1 min-w-52 border rounded-xl px-4 py-3" />
            <input type="number" placeholder="Precio" value={precio} onChange={(e) => setPrecio(e.target.value)} className="w-40 border rounded-xl px-4 py-3" />
            <select value={categoria} onChange={(e) => setCategoria(e.target.value)} className="w-44 border rounded-xl px-4 py-3">
              {CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
            </select>
            <input type="file" accept="image/*" onChange={(e) => setImagen(e.target.files?.[0] || null)} className="border rounded-xl px-4 py-3" />
            <button onClick={crearProducto} disabled={loadingCreate} className="bg-orange-600 text-white px-6 py-3 rounded-xl disabled:opacity-60">{loadingCreate ? "Creando..." : "Crear"}</button>
          </div>
        </section>

        <section>
          <h2 className="text-3xl font-semibold mb-5">Productos ({productos.length})</h2>
          <div className="bg-white rounded-2xl shadow p-4 overflow-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left border-b">
                  <th className="py-2">ID</th>
                  <th>Imagen</th>
                  <th>Nombre</th>
                  <th>Categoria</th>
                  <th>Precio</th>
                  <th>Accion</th>
                </tr>
              </thead>
              <tbody>
                {productos.map((prod) => (
                  <tr key={prod.id} className="border-b">
                    <td className="py-2">{prod.id}</td>
                    <td>{prod.imagen ? <img src={`http://localhost:3000/uploads/${prod.imagen}`} alt={prod.nombre} className="w-14 h-10 rounded object-cover" /> : "-"}</td>
                    <td>{prod.nombre}</td>
                    <td>{prod.categoria || "Sin categoria"}</td>
                    <td>${Number(prod.precio).toLocaleString("es-AR")}</td>
                    <td>
                      <button onClick={() => eliminarProducto(prod.id)} className="bg-red-500 text-white px-3 py-2 rounded-lg text-xs flex items-center gap-1">
                        <Trash2 size={14} /> Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-3xl font-semibold mb-5">Pedidos ({pedidos.length})</h2>
          <div className="bg-white rounded-2xl shadow p-4 overflow-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left border-b">
                  <th className="py-2">Pedido</th>
                  <th>Cliente</th>
                  <th>Telefono</th>
                  <th>Fecha/Hora</th>
                  <th>Total</th>
                  <th>Estado</th>
                  <th>Accion</th>
                </tr>
              </thead>
              <tbody>
                {pedidos.map((pedido) => (
                  <tr key={pedido.id} className="border-b">
                    <td className="py-2">#{pedido.id}</td>
                    <td>{pedido.user?.name || "Anonimo"}</td>
                    <td>{pedido.phone || "Sin dato"}</td>
                    <td>{new Date(pedido.createdAt).toLocaleString("es-AR")}</td>
                    <td>${Number(pedido.total).toLocaleString("es-AR")}</td>
                    <td>
                      <select value={pedido.status} onChange={(e) => actualizarEstadoPedido(pedido.id, e.target.value)} className="border rounded px-2 py-1">
                        <option value="pending">Pendiente</option>
                        <option value="preparing">Preparando</option>
                        <option value="ready">Listo</option>
                        <option value="delivered">Entregado</option>
                        <option value="cancelled">Cancelado</option>
                      </select>
                    </td>
                    <td>
                      {pedido.status !== "cancelled" && (
                        <button onClick={() => cancelarPedido(pedido.id)} className="bg-red-500 text-white px-3 py-1 rounded-lg text-xs">
                          Cancelar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

export default AdminDashboard;