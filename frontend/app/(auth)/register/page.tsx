"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import { useDispatch } from "react-redux";
import { setUser } from "@/lib/store";
import { authApi } from "@/lib/api/client";

const schema = z.object({
  nickname: z.string().min(2, "닉네임은 2자 이상이어야 합니다").max(50),
  email: z.string().email("유효한 이메일을 입력하세요"),
  password: z.string().min(8, "비밀번호는 8자 이상이어야 합니다"),
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, {
  message: "비밀번호가 일치하지 않습니다",
  path: ["confirmPassword"],
});
type FormData = z.infer<typeof schema>;

export default function RegisterPage() {
  const router = useRouter();
  const dispatch = useDispatch();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    try {
      const res = await authApi.register({
        email: data.email,
        password: data.password,
        nickname: data.nickname,
      });
      const { accessToken, ...user } = res.data;
      Cookies.set("access_token", accessToken, { expires: 1 });
      dispatch(setUser({ ...user, accessToken }));
      toast.success("회원가입이 완료되었습니다!");
      router.push("/onboarding");
    } catch (err: any) {
      toast.error(err.response?.data?.message || "회원가입에 실패했습니다");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="card w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-slate-800">회원가입</h1>
          <p className="text-slate-500 mt-1">스펙업과 함께 시작하세요</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">닉네임</label>
            <input {...register("nickname")} className="input-field" placeholder="닉네임 입력" />
            {errors.nickname && <p className="text-red-500 text-xs mt-1">{errors.nickname.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">이메일</label>
            <input type="email" {...register("email")} className="input-field" placeholder="email@example.com" />
            {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">비밀번호</label>
            <input type="password" {...register("password")} className="input-field" placeholder="8자 이상" />
            {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">비밀번호 확인</label>
            <input type="password" {...register("confirmPassword")} className="input-field" placeholder="비밀번호 재입력" />
            {errors.confirmPassword && <p className="text-red-500 text-xs mt-1">{errors.confirmPassword.message}</p>}
          </div>

          <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-3">
            {isSubmitting ? "가입 중..." : "회원가입"}
          </button>
        </form>

        <p className="text-center text-sm text-slate-500 mt-6">
          이미 계정이 있으신가요?{" "}
          <Link href="/login" className="text-primary-600 font-medium hover:underline">로그인</Link>
        </p>
      </div>
    </div>
  );
}
