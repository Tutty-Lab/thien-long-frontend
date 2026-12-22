import type { ComponentProps } from 'react';
import { Search } from 'lucide-react';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';

export function SearchField({ className, ...props }: ComponentProps<'input'>) {
  return (
    <InputGroup className={className}>
      <InputGroupAddon><Search aria-hidden/></InputGroupAddon>
      <InputGroupInput type="search" aria-label={props.placeholder} {...props}/>
    </InputGroup>
  );
}
