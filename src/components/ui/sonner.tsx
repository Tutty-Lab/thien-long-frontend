import {Toaster as Sonner,type ToasterProps} from 'sonner';

export function Toaster(props:ToasterProps){
 return <Sonner position="top-center" closeButton richColors duration={3200} visibleToasts={2} mobileOffset={14} toastOptions={{style:{fontSize:'13px',fontFamily:'Be Vietnam Pro, sans-serif',boxShadow:'0 4px 20px rgb(0 0 0 / 8%)'}}} {...props}/>;
}
