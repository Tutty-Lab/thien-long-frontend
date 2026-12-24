import {Input} from '@/components/ui/input';
import {FieldSet} from '@/components/ui/field';
import {rateLimitMessage} from '@/lib/feedback';
import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { Spinner } from '@/components/ui/spinner';
import { clearFormError, formError } from '@/lib/feedback';
import { apiUrl } from '@/lib/tenant';

const fields = [
  ['currentPassword','Mật khẩu hiện tại'],
  ['newPassword','Mật khẩu mới'],
  ['confirmation','Nhập lại mật khẩu mới'],
] as const;

function PasswordField({name,label,invalid}:{name:string;label:string;invalid:boolean}) {
  const [show,setShow]=useState(false);
  return <Field className="gap-2">
    <FieldLabel htmlFor={name}>{label}</FieldLabel>
    <InputGroup className="h-11 bg-card">
      <InputGroupInput id={name} name={name} type={show?'text':'password'} required
        autoComplete={name==='currentPassword'?'current-password':'new-password'}
        aria-invalid={invalid||undefined}/>
      <InputGroupAddon align="inline-end">
        <InputGroupButton size="icon-sm" aria-label={(show?'Ẩn ':'Hiện ')+label.toLowerCase()}
          onClick={()=>setShow(!show)}>{show?<EyeOff/>:<Eye/>}</InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  </Field>;
}

export function AdminPassword({onSignOut,preview}:{onSignOut:()=>void;preview:boolean}) {
  const [invalidField,setInvalidField]=useState('');
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  async function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if (busy || preview) return;
    const form=e.currentTarget;
    const fields=new FormData(form);
    const currentPassword=String(fields.get('currentPassword')??'');
    const newPassword=String(fields.get('newPassword')??'');
    function invalid(name:string,message:string){
      setInvalidField(name);
      form.querySelector<HTMLInputElement>('#'+name)?.focus();
      formError(message);
    }
    if (!newPassword.trim() || newPassword.length<6 || newPassword.length>256)
      return invalid('newPassword','Mật khẩu mới cần từ 6 đến 256 ký tự.');
    if (newPassword===currentPassword)
      return invalid('newPassword','Mật khẩu mới phải khác mật khẩu hiện tại.');
    if (newPassword!==fields.get('confirmation'))
      return invalid('confirmation','Mật khẩu nhập lại chưa khớp.');
    setBusy(true);
    try {
      const response=await fetch(apiUrl('admin-password'),{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({currentPassword,newPassword}),
      });
      if (response.status===401 || response.status===409) {
        setOpen(false);
        onSignOut();
        return formError('Phiên đã hết hạn. Vui lòng đăng nhập lại.');
      }
      if (response.status===403) return invalid('currentPassword','Mật khẩu hiện tại không đúng.');
      if (response.status===429) return formError(rateLimitMessage(response));
      if (!response.ok || (await response.json()).ok!==true) throw Error();
      form.reset();
      setOpen(false);
      onSignOut();
      toast.success('Đã đổi mật khẩu. Đăng nhập lại bằng mật khẩu mới.');
    } catch {
      formError('Chưa đổi được mật khẩu. Vui lòng thử lại.');
    } finally { setBusy(false); }
  }
  return <Dialog open={open} onOpenChange={v=>{if(!busy){setOpen(v);setInvalidField('');clearFormError()}}}>
    <DialogTrigger asChild><Button variant="outline" disabled={preview}><KeyRound/>Đổi mật khẩu</Button></DialogTrigger>
    <DialogContent className="max-h-[92dvh] overflow-auto bg-card sm:max-w-sm" showCloseButton={!busy}>
      <DialogHeader>
        <DialogTitle>Đổi mật khẩu</DialogTitle>
        <DialogDescription>Sau khi đổi, tài khoản admin sẽ đăng xuất trên mọi thiết bị.</DialogDescription>
      </DialogHeader>
      <form onSubmit={save} onInput={()=>{setInvalidField('');clearFormError()}}>
        <Input type="hidden" hidden name="username" autoComplete="username" value="admin"/>
        <FieldSet disabled={busy} className="m-0 grid min-w-0 gap-4 p-0">
          {fields.map(([name,label])=><PasswordField key={name} name={name} label={label} invalid={invalidField===name}/>)}
          <Button className="mt-1 h-11" type="submit">{busy&&<Spinner/>}Lưu mật khẩu</Button>
        </FieldSet>
      </form>
    </DialogContent>
  </Dialog>;
}
