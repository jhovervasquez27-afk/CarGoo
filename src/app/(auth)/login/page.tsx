import LoginForm from "@/components/auth/LoginForm";

export const metadata = {
  title: "Iniciar Sesión | CarGoo Huamanga",
  description: "Accede a tu cuenta de cliente o transportista en CarGoo Huamanga.",
};

export default function LoginPage() {
  return (
    <div className="min-h-[calc(100vh-10rem)] flex items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <LoginForm />
    </div>
  );
}
