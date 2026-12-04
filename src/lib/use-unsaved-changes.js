'use client';

import { useEffect } from 'react';

export function useUnsavedChanges(dirty) {
  useEffect(()=>{
    if(!dirty)return;
    const unload=e=>{e.preventDefault();e.returnValue='';};
    const navigate=e=>{
      const a=e.target.closest?.('a[href]');
      if(!a||a.target==='_blank'||a.hasAttribute('download')||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      const url=new URL(a.href,location.href);
      if(url.pathname===location.pathname&&url.search===location.search)return;
      if(!window.confirm('You have unsaved changes. Leave without saving?')){e.preventDefault();e.stopPropagation();}
    };
    window.addEventListener('beforeunload',unload);document.addEventListener('click',navigate,true);
    return()=>{window.removeEventListener('beforeunload',unload);document.removeEventListener('click',navigate,true);};
  },[dirty]);
}
