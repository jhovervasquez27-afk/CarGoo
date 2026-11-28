import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isProtectedRoute = pathname.startsWith("/carrier") || pathname.startsWith("/quote");

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  // Evitar llamadas remotas innecesarias a Supabase en rutas públicas (/, /login, /register)
  if (!isProtectedRoute) {
    return response;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey || supabaseUrl.includes("placeholder")) {
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  // Validación segura de autenticación en el servidor usando getUser() solo en rutas protegidas
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // 1. Control de acceso para rutas exclusivas de transportistas (/carrier/*)
  if (pathname.startsWith("/carrier")) {
    if (!user) {
      // Usuario no autenticado: redirigir al login
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("redirect", pathname);
      return NextResponse.redirect(url);
    }

    // 2. Control de roles: un Cliente NO puede acceder a funciones de Transportista
    const userRole = user.user_metadata?.role || "cliente";
    if (userRole !== "transportista") {
      const url = request.nextUrl.clone();
      url.pathname = "/quote"; // Redirigir al cliente a su área correspondiente
      return NextResponse.redirect(url);
    }
  }

  // 2. Control de acceso para el flujo de cotización de clientes (/quote)
  if (pathname.startsWith("/quote")) {
    if (!user) {
      // Usuario no autenticado: redirigir al login con redirección de retorno
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("redirect", pathname);
      return NextResponse.redirect(url);
    }

    // Control de roles: un Transportista es redirigido a su panel de vehículo
    const userRole = user.user_metadata?.role || "cliente";
    if (userRole === "transportista") {
      const url = request.nextUrl.clone();
      url.pathname = "/carrier/vehicle";
      return NextResponse.redirect(url);
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
