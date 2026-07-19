import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, NavLink } from 'react-router';
import { loginUser } from "../authSlice";
import { useEffect, useState } from 'react';
import '../App.css';

const loginSchema = z.object({
  emailId: z.string().email("Invalid Email"),
  password: z.string().min(8, "Password is too weak")
});

function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isAuthenticated, loading, error } = useSelector((state) => state.auth);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(loginSchema) });
  const handleGoogleLogin = () => {
    console.log(`${import.meta.env.VITE_API_URL}`);
    window.location.href = `${import.meta.env.VITE_API_URL}/user/auth/google`;
  };
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/');
    }
  }, [isAuthenticated, navigate]);

  const onSubmit = (data) => {
    dispatch(loginUser(data));
  };

  return (
    <div className="cx-page">
      <div className="cx-decor" aria-hidden="true">
        <span className="cx-decor-a">{'{ }'}</span>
        <span className="cx-decor-b">{'=>'}</span>
        <span className="cx-decor-c">{'01'}</span>
        <span className="cx-decor-d">{'</>'}</span>
        <span className="cx-decor-e">{'if()'}</span>
      </div>
      <div className="cx-shell">
        <div className="cx-brand">
          Compile<span className="cx-brand-x">X</span>
          <span className="cx-cursor" aria-hidden="true"></span>
        </div>
        <p className="cx-tagline">Sign in to pick up where you left off.</p>

        <div className="cx-window">
          <div className="cx-titlebar">
            <span className="cx-dot cx-dot-a"></span>
            <span className="cx-dot cx-dot-b"></span>
            <span className="cx-dot cx-dot-c"></span>
            <span className="cx-filename">auth / <b>login.tsx</b></span>
          </div>

          {error && (
            <div className="cx-errbanner">// Error: {typeof error === 'string' ? error : 'Login failed. Check your credentials.'}</div>
          )}

          <p className="cx-comment">// Welcome back, developer</p>

          <form className="cx-form" onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className={`cx-line ${errors.emailId ? '' : ''}`}>
              <span className="cx-lineno">01</span>
              <div className="cx-field">
                <div className="cx-keyrow">
                  <span className="cx-key">email</span>
                  <span className="cx-punct">:</span>
                  <span className="cx-type">string</span>
                </div>
                <div className="cx-input-wrap">
                  <input
                    type="email"
                    placeholder="john@example.com"
                    className={`cx-input ${errors.emailId ? 'cx-input-error' : ''}`}
                    {...register('emailId')}
                  />
                </div>
                {errors.emailId && (
                  <div className="cx-fielderr">// {errors.emailId.message}</div>
                )}
              </div>
            </div>

            <div className="cx-line">
              <span className="cx-lineno">02</span>
              <div className="cx-field">
                <div className="cx-keyrow">
                  <span className="cx-key">password</span>
                  <span className="cx-punct">:</span>
                  <span className="cx-type">string</span>
                </div>
                <div className="cx-input-wrap">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    className={`cx-input cx-input-pw ${errors.password ? 'cx-input-error' : ''}`}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    className="cx-eye"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
                {errors.password && (
                  <div className="cx-fielderr">// {errors.password.message}</div>
                )}
              </div>
            </div>

            <div className="cx-run">
              <span className="cx-prompt">$</span>
              <button type="submit" className="cx-run-btn" disabled={loading}>
                {loading ? (
                  <>
                    <span className="cx-spinner" aria-hidden="true"></span>
                    compiling...
                  </>
                ) : (
                  <>
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                      <path d="M2 1.5v9l8-4.5-8-4.5z" />
                    </svg>
                    run login()
                  </>
                )}
              </button>
            </div>
          </form>
          <div className="cx-divider">
            <span className="cx-divider-line"></span>
            <span className="cx-divider-text">// or continue with</span>
            <span className="cx-divider-line"></span>
          </div>

          <button
            type="button"
            className="cx-google-btn"
            onClick={handleGoogleLogin}
          >
            <svg width="18" height="18" viewBox="0 0 48 48">
              <path fill="#FFC107" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12
                s5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24
                s8.955,20,20,20s20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"/>
              <path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039
                l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"/>
              <path fill="#4CAF50" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36
                c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"/>
              <path fill="#1976D2" d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571
                c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24
                C44,22.659,43.862,21.35,43.611,20.083z"/>
            </svg>
            <span>sign in with google</span>
          </button>
        </div>

        <p className="cx-footer">
          New to CompileX? <NavLink to="/signup">Create an account</NavLink>
        </p>
      </div>
    </div>
  );
}

export default Login;