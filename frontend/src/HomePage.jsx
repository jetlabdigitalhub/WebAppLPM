import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import iainLogo from './assets/LOGO/IAIN CURUP.jpg'
import lpmLogo from './assets/LOGO/LPM IAIN Curup.jpg'
import jetlabLogo from './assets/LOGO/Jetlab.jpg'
import './HomePage.css'

const USERS_KEY='lpm-demo-users'

async function hashPassword(value){
 const bytes=new TextEncoder().encode(value)
 const digest=await crypto.subtle.digest('SHA-256',bytes)
 return Array.from(new Uint8Array(digest)).map(byte=>byte.toString(16).padStart(2,'0')).join('')
}

function readUsers(){
 try{return JSON.parse(localStorage.getItem(USERS_KEY)||'[]')}catch{return []}
}

export default function HomePage(){
 const navigate=useNavigate()
 const [mode,setMode]=useState('login')
 const [showPassword,setShowPassword]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [busy,setBusy]=useState(false)

 const openDashboard=(access='temporary')=>{
  sessionStorage.setItem('lpm-dashboard-access',access)
  navigate('/dashboard')
 }

 const submit=async event=>{
  event.preventDefault()
  setError('')
  setNotice('')
  setBusy(true)
  const form=new FormData(event.currentTarget)
  const email=String(form.get('email')||'').trim().toLowerCase()
  const password=String(form.get('password')||'')
  try{
   const passwordHash=await hashPassword(password)
   const users=readUsers()
   if(mode==='register'){
    const name=String(form.get('name')||'').trim()
    if(!name||!email||!password){setError('Nama, email, dan password wajib diisi.');return}
    if(users.some(user=>user.email===email)){setError('Email sudah terdaftar. Silakan login.');return}
    users.push({name,email,passwordHash})
    localStorage.setItem(USERS_KEY,JSON.stringify(users))
    setMode('login')
    setNotice('Registrasi berhasil. Silakan login dengan akun baru.')
    event.currentTarget.reset()
    return
   }
   const user=users.find(item=>item.email===email&&item.passwordHash===passwordHash)
   if(!user){setError('Email atau password tidak sesuai.');return}
   sessionStorage.setItem('lpm-dashboard-access','authenticated')
   sessionStorage.setItem('lpm-current-user',JSON.stringify({name:user.name,email:user.email}))
   navigate('/dashboard')
  }catch{
   setError('Autentikasi gagal diproses. Silakan coba lagi.')
  }finally{
   setBusy(false)
  }
 }

 const switchMode=next=>{
  setMode(next)
  setError('')
  setNotice('')
  setShowPassword(false)
 }

 return <main className="home-page">
  <section className="home-branding">
   <div className="home-branding-overlay"/>
   <div className="home-logo-row" aria-label="Logo IAIN Curup, LPM IAIN Curup, dan Jetlab">
    <img src={iainLogo} alt="IAIN Curup"/>
    <img src={lpmLogo} alt="LPM IAIN Curup"/>
    <a href="https://jetlab.id" target="_blank" rel="noopener noreferrer" aria-label="Buka website Jetlab di tab baru">
     <img src={jetlabLogo} alt="Jetlab"/>
    </a>
   </div>
   <div className="home-tagline">
    <span className="home-eyebrow">LEMBAGA PENJAMINAN MUTU</span>
    <h1>Menjamin mutu,<br/><em>mendorong perubahan.</em></h1>
    <p>Platform terpadu LPM IAIN Curup untuk menyusun RPS berbasis OBE, menganalisis kurikulum, dan mendukung peningkatan mutu akademik.</p>
    <div className="home-feature-list">
     <span>RPS Berbasis OBE</span>
     <span>Analisis Kurikulum</span>
     <span>ChatLPM</span>
    </div>
   </div>
  </section>

  <section className="home-auth">
   <div className="home-auth-card">
    <div className="home-auth-heading">
     <span className="home-auth-eyebrow">RPS OBE IAIN CURUP</span>
     <h2>{mode==='login'?'Selamat datang kembali':'Buat akun baru'}</h2>
     <p>{mode==='login'?'Masuk untuk melanjutkan ke dashboard aplikasi.':'Daftar untuk membuat akun demo pada perangkat ini.'}</p>
    </div>
    <div className="home-auth-tabs" role="tablist">
     <button type="button" className={mode==='login'?'active':''} onClick={()=>switchMode('login')} role="tab" aria-selected={mode==='login'}>Login</button>
     <button type="button" className={mode==='register'?'active':''} onClick={()=>switchMode('register')} role="tab" aria-selected={mode==='register'}>Register</button>
    </div>
    <form className="home-auth-form" onSubmit={submit}>
     {mode==='register'&&<label><span>Nama lengkap</span><div className="home-input"><UserRound size={18}/><input name="name" autoComplete="name" placeholder="Nama lengkap"/></div></label>}
     <label><span>Email</span><div className="home-input"><Mail size={18}/><input name="email" type="email" autoComplete="email" placeholder="nama@email.com" required/></div></label>
     <label><span>Password</span><div className="home-input"><LockKeyhole size={18}/><input name="password" type={showPassword?'text':'password'} autoComplete={mode==='login'?'current-password':'new-password'} placeholder="Minimal 6 karakter" minLength={6} required/><button type="button" onClick={()=>setShowPassword(value=>!value)} aria-label={showPassword?'Sembunyikan password':'Tampilkan password'}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>
     {error&&<div className="home-auth-message error">{error}</div>}
     {notice&&<div className="home-auth-message notice">{notice}</div>}
     <button className="home-submit" type="submit" disabled={busy}>{busy?'Memproses...':mode==='login'?'Masuk':'Daftar'}<ArrowRight size={18}/></button>
    </form>
    <div className="home-divider"><span>akses sementara</span></div>
    <button type="button" className="home-dashboard" onClick={()=>openDashboard()}>Buka Dashboard <ArrowRight size={18}/></button>
    <small className="home-auth-note">Akses sementara melewati login untuk kebutuhan pengembangan.</small>
   </div>
  </section>
 </main>
}
