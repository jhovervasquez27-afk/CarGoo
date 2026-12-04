import Link from "next/link";
import { ArrowRight, MapPin, Sparkles, Truck } from "lucide-react";
import HomeHeroActions from "@/components/ui/HomeHeroActions";
import RevealOnScroll from "@/components/ui/RevealOnScroll";

export default function HomePage() {
  const mobilityCards = [
    {
      tag: "Ligero",
      title: "Moto lineal",
      image:
        "https://images.unsplash.com/photo-1795357586322-ba87d6222bb1?auto=format&fit=crop&w=1000&q=80",
      description: "Conductores independientes para encargos y cajas pequeñas.",
    },
    {
      tag: "Particular",
      title: "Auto o van",
      image:
        "https://images.unsplash.com/photo-1772631300201-b34b1ea7ce1c?auto=format&fit=crop&w=1000&q=80",
      description: "Propietarios locales para maletas, compras y bultos.",
    },
    {
      tag: "Más solicitado",
      title: "Camioneta",
      image: "/inicio2.jpg",
      description: "Dueños de camionetas listos para muebles y mudanzas ágiles.",
      featured: true,
    },
    {
      tag: "Gran carga",
      title: "Camión",
      image:
        "https://images.unsplash.com/photo-1780765904257-14cb38c00c78?auto=format&fit=crop&w=1000&q=80",
      description: "Transportistas independientes para mudanzas completas.",
    },
  ];

  const scenarios = [
    {
      tag: "Mudanza de hogar",
      title: "Traslada muebles y cajas",
      description:
        "Encuentra conductores con camioneta o camión propio según el tamaño de tu mudanza.",
    },
    {
      tag: "Trato directo",
      title: "Unidades de dueños locales",
      description:
        "CarGoo conecta tu solicitud directamente con transportistas que operan su propia unidad.",
    },
    {
      tag: "Cargas puntuales",
      title: "Equipos y compras grandes",
      description:
        "Coordina el traslado de electrodomésticos o mercadería entre distritos de Huamanga.",
    },
  ];

  const steps = [
    {
      number: "01",
      title: "Describe tu carga",
      description: "Elige el tipo de vehículo propio que requiere tu traslado.",
    },
    {
      number: "02",
      title: "Marca tu ruta",
      description: "Indica origen y destino en el mapa de Huamanga.",
    },
    {
      number: "03",
      title: "Publica tu solicitud",
      description: "Tu pedido queda visible para conductores con esa unidad.",
    },
    {
      number: "04",
      title: "Conecta directo",
      description: "Un transportista independiente acepta y realiza el traslado.",
    },
  ];

  const marqueeItems = [
    "Intermediario digital en Huamanga",
    "Conductores con unidad propia",
    "Ayacucho",
    "San Juan Bautista",
    "Carmen Alto",
    "Jesús Nazareno",
    "Andrés Avelino Cáceres",
    "Conexión directa cliente–transportista",
  ];

  return (
    <div className="bg-[#f5f5f7] text-zinc-900">
      {/* Hero — Imagen inicio1.jpg a pantalla completa */}
      <section className="relative overflow-hidden min-h-[88vh] flex flex-col justify-between py-14 sm:py-20 bg-[#141416]">
        <img
          src="/inicio1.jpg"
          alt="CarGoo puente entre clientes y transportistas en Huamanga"
          className="absolute inset-0 w-full h-full object-cover object-center animate-slow-zoom"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(20,20,22,0.78) 0%, rgba(20,20,22,0.28) 46%, rgba(20,20,22,0.88) 100%)",
          }}
        />

        <div className="relative z-10 max-w-[1200px] w-full mx-auto px-6 sm:px-8 flex flex-col lg:flex-row lg:items-start justify-between gap-10 text-white">
          <div className="animate-fade-up">
            <h1 className="text-[clamp(64px,11vw,131px)] font-bold tracking-[-0.02em] leading-[0.85] select-none">
              CarGoo<sup className="text-[0.3em] font-bold tracking-normal -top-[1.4em]">®</sup>
            </h1>
            <p className="text-[18px] text-white/85 mt-6 max-w-md leading-[1.61]">
              Conectamos tu traslado con transportistas independientes que cuentan con
              unidad propia en Huamanga.
            </p>
          </div>

          <p className="text-[clamp(38px,5vw,63px)] font-bold tracking-[-0.02em] leading-none lg:text-right animate-fade-up-delay-1">
            Tu carga.
            <br />
            <span className="bg-gradient-to-r from-amber-400 to-orange-500 bg-clip-text text-transparent">
              Su vehículo.
            </span>
          </p>
        </div>

        <div className="relative z-10 max-w-[1200px] w-full mx-auto px-6 sm:px-8 mt-12 sm:mt-16 flex justify-end animate-fade-up-delay-2">
          <HomeHeroActions />
        </div>
      </section>

      {/* Cinta animada continua */}
      <div className="bg-[#141416] text-white py-4 overflow-hidden border-y border-white/10">
        <div className="animate-marquee flex items-center gap-8 text-[15px] font-bold tracking-wide">
          {[...marqueeItems, ...marqueeItems].map((item, index) => (
            <span
              key={`${item}-${index}`}
              className="inline-flex items-center gap-8 whitespace-nowrap"
            >
              <span className="text-zinc-300">{item}</span>
              <span className="w-2 h-2 rounded-full bg-gradient-to-r from-amber-400 to-orange-500" />
            </span>
          ))}
        </div>
      </div>

      {/* Modalidades de unidades de transportistas independientes */}
      <section className="py-20 sm:py-24 bg-[#f5f5f7]">
        <div className="max-w-[1200px] mx-auto px-6 sm:px-8 space-y-12">
          <RevealOnScroll>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <span className="text-[12px] font-bold uppercase tracking-wider text-amber-600 block mb-3">
                  Unidades disponibles
                </span>
                <h2 className="text-[37px] sm:text-[52px] font-bold tracking-[-0.02em] leading-none text-zinc-900">
                  Conductores con unidad propia.
                </h2>
              </div>
              <Link
                href="/quote"
                className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 text-[15px] font-bold px-6 py-3.5 rounded-full hover:from-amber-300 hover:to-orange-400 shadow-lg shadow-orange-500/20 transition-all self-start md:self-auto"
              >
                <span>Cotizar ahora</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </RevealOnScroll>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {mobilityCards.map((card, idx) => (
              <RevealOnScroll key={card.title} delayMs={idx * 90}>
                <Link
                  href="/quote"
                  className={`group block overflow-hidden rounded-3xl border transition-all duration-300 hover:-translate-y-1.5 h-full flex flex-col shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_14px_40px_rgb(0,0,0,0.1)] ${
                    card.featured
                      ? "bg-[#141416] text-white border-white/10"
                      : "bg-white text-zinc-900 border-black/[0.04]"
                  }`}
                >
                  <div className="overflow-hidden h-52">
                    <img
                      src={card.image}
                      alt={card.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <span
                        className={`text-[11px] font-bold uppercase tracking-wider ${
                          card.featured ? "text-amber-400" : "text-amber-600"
                        }`}
                      >
                        {card.tag}
                      </span>
                      <h3 className="text-[22px] font-bold mt-1 leading-tight">
                        {card.title}
                      </h3>
                      <p
                        className={`text-[15px] mt-2 leading-relaxed ${
                          card.featured ? "text-zinc-400" : "text-zinc-500"
                        }`}
                      >
                        {card.description}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[14px] font-bold ${
                        card.featured ? "text-amber-400" : "text-zinc-900"
                      }`}
                    >
                      <span>Solicitar</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </span>
                  </div>
                </Link>
              </RevealOnScroll>
            ))}
          </div>
        </div>
      </section>

      {/* Sección intercalada a imagen completa — inicio2.jpg */}
      <section className="relative overflow-hidden min-h-[78vh] flex items-center py-20 sm:py-28 bg-[#141416] text-white">
        <img
          src="/inicio2.jpg"
          alt="Camioneta de transportista independiente en Huamanga"
          className="absolute inset-0 w-full h-full object-cover object-center animate-slow-zoom"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(20,20,22,0.82) 0%, rgba(20,20,22,0.52) 45%, rgba(20,20,22,0.9) 100%)",
          }}
        />

        <div className="relative z-10 max-w-[1200px] w-full mx-auto px-6 sm:px-8 space-y-10">
          <RevealOnScroll>
            <div className="max-w-2xl">
              <span className="text-[12px] font-bold uppercase tracking-wider text-amber-400 block mb-3">
                Conexión directa
              </span>
              <h2 className="text-[37px] sm:text-[52px] font-bold tracking-[-0.02em] leading-none">
                El puente para cada traslado.
              </h2>
              <p className="text-[18px] text-zinc-300 mt-5 leading-[1.61]">
                Encuentra la unidad exacta para tu mudanza, compra o carga puntual entre los
                distritos de Huamanga.
              </p>
            </div>
          </RevealOnScroll>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {scenarios.map((item, idx) => (
              <RevealOnScroll key={item.title} delayMs={idx * 100}>
                <div className="h-full rounded-3xl bg-[#141416]/60 backdrop-blur-md border border-white/15 hover:border-amber-400/50 p-6 sm:p-7 transition-all duration-300 hover:-translate-y-1">
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-full">
                    {item.tag}
                  </span>
                  <h3 className="text-[21px] font-bold leading-snug mt-3">{item.title}</h3>
                  <p className="text-[15px] text-zinc-300 leading-[1.6] mt-2">
                    {item.description}
                  </p>
                </div>
              </RevealOnScroll>
            ))}
          </div>
        </div>
      </section>

      {/* Cómo funciona — Panel style cards */}
      <section className="py-20 sm:py-24 bg-white">
        <div className="max-w-[1200px] mx-auto px-6 sm:px-8 space-y-12">
          <RevealOnScroll>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <span className="text-[12px] font-bold uppercase tracking-wider text-amber-600 block mb-3">
                  Proceso simple
                </span>
                <h2 className="text-[37px] sm:text-[52px] font-bold tracking-[-0.02em] leading-none text-zinc-900">
                  Cómo funciona.
                </h2>
              </div>
              <Link
                href="/register"
                className="inline-flex items-center gap-2 bg-white hover:bg-[#141416] hover:text-white text-zinc-900 border border-black/10 text-[15px] font-semibold px-6 py-3.5 rounded-full shadow-sm transition-all self-start md:self-auto"
              >
                <span>Crear mi cuenta</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </RevealOnScroll>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((step, idx) => (
              <RevealOnScroll key={step.number} delayMs={idx * 80}>
                <div className="bg-[#f5f5f7] rounded-3xl border border-black/[0.04] hover:border-amber-400/60 p-7 h-full flex flex-col justify-between gap-6 transition-all duration-300 hover:-translate-y-1 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
                  <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 font-bold flex items-center justify-center text-[15px] shadow-md shadow-orange-500/20">
                    {step.number}
                  </span>
                  <div>
                    <h3 className="text-[20px] font-bold text-zinc-900 leading-tight">
                      {step.title}
                    </h3>
                    <p className="text-[15px] text-zinc-500 leading-[1.6] mt-2">
                      {step.description}
                    </p>
                  </div>
                </div>
              </RevealOnScroll>
            ))}
          </div>
        </div>
      </section>

      {/* Sección intercalada a imagen completa — inicio3.jpg */}
      <section className="relative overflow-hidden min-h-[72vh] flex items-center py-20 sm:py-28 bg-[#141416] text-white">
        <img
          src="/inicio3.jpg"
          alt="Transportistas independientes en Huamanga"
          className="absolute inset-0 w-full h-full object-cover object-center animate-slow-zoom"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(20,20,22,0.92) 0%, rgba(20,20,22,0.68) 55%, rgba(20,20,22,0.35) 100%)",
          }}
        />

        <div className="relative z-10 max-w-[1200px] w-full mx-auto px-6 sm:px-8">
          <RevealOnScroll>
            <div className="max-w-2xl space-y-6">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#202023]/80 backdrop-blur-md border border-white/10 px-4 py-2 text-[12px] font-bold uppercase tracking-wider text-amber-400">
                <Truck className="w-3.5 h-3.5" />
                Plataforma intermediaria
              </span>
              <h2 className="text-[34px] sm:text-[52px] font-bold tracking-[-0.02em] leading-none">
                Unimos clientes y dueños de unidades en Huamanga.
              </h2>
              <p className="text-[18px] leading-[1.61] text-zinc-300">
                No somos una empresa de envíos tradicional: somos la red digital donde
                quienes necesitan mover carga encuentran transportistas locales con vehículo
                propio.
              </p>
              <p className="flex items-start gap-2 text-[15px] text-zinc-400 leading-[1.6]">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                Ayacucho · San Juan Bautista · Carmen Alto · Jesús Nazareno · Andrés Avelino
                Cáceres
              </p>
              <div className="pt-2 flex flex-wrap gap-4">
                <Link
                  href="/quote"
                  className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 text-[15px] font-bold px-6 py-3.5 rounded-full hover:from-amber-300 hover:to-orange-400 shadow-lg shadow-orange-500/20 transition-all"
                >
                  <span>Explorar cotizador</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/carrier/vehicle"
                  className="inline-flex items-center gap-2 bg-[#202023]/80 backdrop-blur-md text-white border border-white/20 text-[15px] font-semibold px-6 py-3.5 rounded-full hover:bg-white hover:text-zinc-900 transition-all"
                >
                  <span>Tengo una unidad</span>
                </Link>
              </div>
            </div>
          </RevealOnScroll>
        </div>
      </section>

      {/* Cierre — Imagen completa transportistas.jpg */}
      <section className="relative overflow-hidden min-h-[62vh] flex items-center py-20 bg-[#141416] text-white">
        <img
          src="/transportistas.jpg"
          alt="Súmate como transportista a CarGoo"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(20,20,22,0.72) 0%, rgba(20,20,22,0.5) 50%, rgba(20,20,22,0.92) 100%)",
          }}
        />

        <div className="relative z-10 max-w-[1200px] w-full mx-auto px-6 sm:px-8 text-center">
          <RevealOnScroll>
            <div className="max-w-2xl mx-auto space-y-6">
              <span className="inline-block text-[12px] font-bold uppercase tracking-wider text-amber-400">
                Súmate a la red
              </span>
              <h2 className="text-[37px] sm:text-[56px] font-bold tracking-[-0.02em] leading-none">
                Tu carga.{" "}
                <span className="bg-gradient-to-r from-amber-400 to-orange-500 bg-clip-text text-transparent">
                  Nuestro destino.
                </span>
              </h2>
              <p className="text-[17px] text-zinc-300 leading-[1.61]">
                Cotiza tu traslado en minutos o registra tu vehículo para recibir
                solicitudes de clientes en toda la ciudad.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                <Link
                  href="/quote"
                  className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 text-[15px] font-bold px-6 py-3.5 rounded-full hover:from-amber-300 hover:to-orange-400 shadow-lg shadow-orange-500/20 transition-all"
                >
                  <span>Cotizar traslado</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/carrier/vehicle"
                  className="inline-flex items-center justify-center bg-[#202023]/80 backdrop-blur-md text-white border border-white/20 text-[15px] font-semibold px-6 py-3.5 rounded-full hover:bg-white hover:text-zinc-900 transition-all"
                >
                  Soy transportista
                </Link>
              </div>
            </div>
          </RevealOnScroll>
        </div>
      </section>
    </div>
  );
}
