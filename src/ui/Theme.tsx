import { createContext,useCallback,useContext,useLayoutEffect,useRef,useState,type ReactNode } from 'react';
import { Moon,Sun } from 'lucide-react';
type Theme='light'|'dark';
const KIOSK_KEY='mario_kiosk_theme';
const ACCENT_KEY='mario_store_accent_v1';
const Context=createContext<{theme:Theme;accent:string;toggle:()=>void;identify:(id:number|null)=>void;setAccent:(next:string)=>void}|null>(null);
function read(key:string):Theme {try{const value=localStorage.getItem(key)??localStorage.getItem(KIOSK_KEY);if(value==='dark'||value==='light')return value;}catch{/* A theme preference must never prevent login. */}return 'dark';}
function readAccent():string {try{return localStorage.getItem(ACCENT_KEY)||'classic';}catch{return 'classic';}}
export function ThemeProvider({children}:{children:ReactNode}){
  const currentKey=useRef(KIOSK_KEY);
  const loginOverride=useRef<Theme|null>(null);
  const [theme,setTheme]=useState<Theme>(()=>read(KIOSK_KEY));
  const [accent,setAccentState]=useState<string>(()=>readAccent());
  useLayoutEffect(()=>{
    document.documentElement.dataset.theme=theme;
    document.documentElement.dataset.accent=accent;
    document.documentElement.style.colorScheme=theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='dark'?'#0d1117':'#f3f6f4');
  },[theme,accent]);
  const identify=useCallback((id:number|null)=>{
    if(id===null){
      currentKey.current=KIOSK_KEY;
      setTheme(read(KIOSK_KEY));
      return;
    }
    const userKey=`mario_theme_user_${id}`;
    currentKey.current=userKey;
    if(loginOverride.current!==null){
      const picked=loginOverride.current;
      loginOverride.current=null;
      setTheme(picked);
      try{localStorage.setItem(userKey,picked);}catch{/* Storage optional. */}
      return;
    }
    setTheme(read(userKey));
  },[]);
  const setAccent=useCallback((next:string)=>{
    const clean=next||'classic';
    setAccentState(clean);
    try{localStorage.setItem(ACCENT_KEY,clean);}catch{/* Storage optional. */}
  },[]);
  function toggle(){
    const next=theme==='light'?'dark':'light';
    setTheme(next);
    try{
      localStorage.setItem(KIOSK_KEY,next);
      if(currentKey.current!==KIOSK_KEY)localStorage.setItem(currentKey.current,next);
      else loginOverride.current=next;
    }catch{/* Use the in-memory preference when storage is unavailable. */}
  }
  return <Context.Provider value={{theme,accent,toggle,identify,setAccent}}>{children}</Context.Provider>;
}
export function useTheme(){const value=useContext(Context);if(!value)throw new Error('Tema no disponible');return value;}
export default function ThemeToggle(){const {theme,toggle}=useTheme();return <button type="button" className="theme-toggle" role="switch" aria-checked={theme==='dark'} aria-label={theme==='dark'?'Modo Mario oscuro activo':'Modo Luigi claro activo'} title={theme==='dark'?'Cambiar a Luigi · claro':'Cambiar a Mario · oscuro'} onClick={toggle}><span className="theme-track-icon theme-track-sun" aria-hidden="true"><Sun size={14}/></span><span className="theme-track-icon theme-track-moon" aria-hidden="true"><Moon size={14}/></span><span className="theme-thumb" aria-hidden="true">{theme==='dark'?<Moon size={14}/>:<Sun size={14}/>}</span></button>;}

