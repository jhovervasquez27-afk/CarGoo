import RegisterForm from "@/components/auth/RegisterForm";

export const metadata = {
  title: "Crear Cuenta | CarGoo Huamanga",
  description: "Regístrate como cliente o transportista en CarGoo Huamanga.",
};

export default function RegisterPage() {
  return (
    <div className="min-h-[calc(100vh-10rem)] flex items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <RegisterForm />
    </div>
  );
}
