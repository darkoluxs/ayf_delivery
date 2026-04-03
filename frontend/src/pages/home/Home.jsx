import { useEffect, useMemo, useState } from "react";

function Home() {
  const [cart, setCart] = useState([]);
  const [showCart, setShowCart] = useState(false);
  const [user, setUser] = useState(null);
  const [productos, setProductos] = useState([]);
  const [publication, setPublication] = useState(null);

  useEffect(() => {
    const storedUser = JSON.parse(localStorage.getItem("user"));
    if (storedUser) setUser(storedUser);
  }, []);

  useEffect(() => {
    fetch("http://localhost:3000/api/products")
      .then((res) => res.json())
      .then((data) => setProductos(Array.isArray(data) ? data : []))
      .catch((err) => console.error(err));

    fetch("http://localhost:3000/api/publication/current")
      .then((res) => res.json())
      .then((data) => setPublication(data || null))
      .catch(() => setPublication(null));
  }, []);

  const publicationProducts = useMemo(() => {
    if (!publication?.categoria) return [];
    return productos.filter((p) => (p.categoria || "Otros") === publication.categoria);
  }, [publication, productos]);

  const grouped = useMemo(() => {
    const map = new Map();
    for (const p of productos) {
      if (publication?.categoria && (p.categoria || "Otros") === publication.categoria) {
        continue;
      }
      const key = p.categoria || "Otros";
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(p);
    }
    return [...map.entries()];
  }, [productos, publication]);

  const total = cart.reduce((sum, item) => sum + Number(item.precio), 0);
  const agregarAlCarrito = (producto) => setCart((prev) => [...prev, producto]);

  const sendOrder = async () => {
    if (cart.length === 0) return;
    const orderData = {
      products: cart.map((item) => ({ ...item, cantidad: 1 })),
      total,
      userId: user?.id || null,
    };
    const phone = prompt("Tu WhatsApp (opcional, ej 54911...):") || "";
    if (phone) orderData.phone = phone;

    try {
      const res = await fetch("http://localhost:3000/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderData),
      });
      const order = await res.json();
      if (!res.ok) throw new Error(order?.error || "No se pudo enviar");
      setCart([]);
      setShowCart(false);
      alert(`Pedido #${order.id} enviado`);
    } catch (err) {
      console.error(err);
      alert("Error al enviar pedido.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 w-full">
      <header className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b px-4 md:px-8 py-4">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <img src="/af-logo.jpeg" alt="A&F" className="h-10 rounded-full" />
            <div>
              <h1 className="font-bold text-orange-600 text-xl">A&F Delivery</h1>
              <p className="text-xs text-gray-500">Hola, {user?.name || "Cliente"}</p>
            </div>
          </div>
          <button onClick={() => setShowCart((v) => !v)} className="bg-orange-500 text-white px-4 py-2 rounded-xl">
            Carrito ({cart.length})
          </button>
        </div>
      </header>

      <main className="w-full max-w-7xl mx-auto px-4 md:px-8 py-6 space-y-8">
        {publication?.flyer && (
          <section className="bg-white rounded-3xl p-4 shadow">
            <h2 className="text-xl font-semibold mb-3">{publication.titulo || "Publicacion destacada"}</h2>
            <img src={`http://localhost:3000/uploads/${publication.flyer}`} alt="Flyer" className="w-full h-[250px] md:h-[340px] object-cover rounded-2xl" />
          </section>
        )}

        {publicationProducts.length > 0 && (
          <section>
            <h2 className="text-2xl font-semibold mb-4">{publication?.categoria || "Destacados"}</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {publicationProducts.map((item) => (
                <article key={item.id} className="bg-white rounded-2xl shadow overflow-hidden hover:shadow-md transition">
                  <img src={item.imagen ? `http://localhost:3000/uploads/${item.imagen}` : "https://via.placeholder.com/600x400"} alt={item.nombre} className="w-full h-36 md:h-40 object-cover" />
                  <div className="p-3">
                    <h3 className="font-semibold text-sm md:text-base">{item.nombre}</h3>
                    <p className="text-orange-600 font-bold mt-1">${Number(item.precio).toLocaleString("es-AR")}</p>
                    <button onClick={() => agregarAlCarrito(item)} className="mt-2 w-full bg-orange-500 text-white py-2 rounded-lg text-sm">Agregar</button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {grouped.map(([cat, items]) => (
          <section key={cat}>
            <h2 className="text-2xl font-semibold mb-4">{cat}</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {items.map((item) => (
                <article key={item.id} className="bg-white rounded-2xl shadow overflow-hidden hover:shadow-md transition">
                  <img src={item.imagen ? `http://localhost:3000/uploads/${item.imagen}` : "https://via.placeholder.com/600x400"} alt={item.nombre} className="w-full h-36 md:h-40 object-cover" />
                  <div className="p-3">
                    <h3 className="font-semibold text-sm md:text-base">{item.nombre}</h3>
                    <p className="text-orange-600 font-bold mt-1">${Number(item.precio).toLocaleString("es-AR")}</p>
                    <button onClick={() => agregarAlCarrito(item)} className="mt-2 w-full bg-orange-500 text-white py-2 rounded-lg text-sm">Agregar</button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </main>

      {showCart && (
        <aside className="fixed right-4 bottom-4 w-80 bg-white rounded-2xl shadow-2xl border p-4">
          <h3 className="font-semibold mb-2">Tu pedido</h3>
          <div className="max-h-56 overflow-y-auto">
            {cart.map((item, i) => (
              <div key={i} className="flex justify-between py-1 text-sm border-b">
                <span>{item.nombre}</span>
                <span>${item.precio}</span>
              </div>
            ))}
          </div>
          <p className="font-bold mt-3">Total: ${total.toLocaleString("es-AR")}</p>
          <button onClick={sendOrder} className="mt-3 w-full bg-green-600 text-white py-2 rounded-lg">Confirmar pedido</button>
        </aside>
      )}
    </div>
  );
}

export default Home;