import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isProtectedRoute =
    pathname.startsWith("/panel") ||
    pathname.startsWith("/carrier/requests") ||
    pathname.startsWith("/requests") ||
    pathname.startsWith("/wallet");
  const isGuestOnlyRoute = pathname === "/login" || pathname === "/register";

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  if (!isProtectedRoute && !isGuestOnlyRoute) {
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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Invitados: si ya tiene sesión activa, redirigir a su panel principal
  if (isGuestOnlyRoute && user) {
    const userRole = user.user_metadata?.role || "cliente";
    const url = request.nextUrl.clone();
    url.pathname =
      userRole === "transportista" ? "/carrier/requests" : "/panel/cliente";
    return NextResponse.redirect(url);
  }

  // Rutas estrictamente protegidas (requieren sesión)
  if (isProtectedRoute && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect", pathname);
    return NextResponse.redirect(url);
  }

  // Control de roles dentro de los paneles privados
  if (user) {
    const userRole = user.user_metadata?.role || "cliente";

    if (
      (pathname.startsWith("/panel/transportista") ||
        pathname.startsWith("/carrier/requests")) &&
      userRole !== "transportista"
    ) {
      const url = request.nextUrl.clone();
      url.pathname = "/panel/cliente";
      return NextResponse.redirect(url);
    }

    if (
      (pathname.startsWith("/panel/cliente") || pathname.startsWith("/requests")) &&
      userRole === "transportista"
    ) {
      const url = request.nextUrl.clone();
      url.pathname = "/carrier/requests";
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
