import { cn } from '@/lib/utils';
import axios from 'axios';
import { Check, ChevronsUpDown, InfoIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '../ui/button';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '../ui/command';
import { Field, FieldDescription, FieldLabel } from '../ui/field';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';

const variants: any = {
    default:
        'border-zinc-300 focus:border-blue-500 focus:ring-blue-500 focus-visible:ring-blue-500 focus-visible:shadow-blue-500/30',
    info: 'border-sky-300 focus:border-sky-500 focus:ring-sky-500 focus-visible:ring-sky-500 focus-visible:shadow-sky-500/30',
    success:
        'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500 focus-visible:ring-emerald-500 focus-visible:shadow-emerald-500/30',
    warning:
        'border-amber-300 focus:border-amber-500 focus:ring-amber-500 focus-visible:ring-amber-500 focus-visible:shadow-amber-500/30',
    danger: 'border-red-300 focus:border-red-500 focus:ring-red-500 focus-visible:ring-red-500 focus-visible:shadow-red-500/30',
};

interface SelectComponentProps {
    placeholder?: string;
    data?: any;
    dataSelected?: any;
    label?: string;
    errors?: any;
    helperText?: any;
    multiple?: boolean;
    handleOnChange?: any;
    fetchDataUrl?: string;
    color?: 'default' | 'info' | 'success' | 'warning' | 'danger';
    disabled?: boolean;
    [key: string]: any;
}

export const SelectComponent = ({
    placeholder = 'Select option...',
    data,
    dataSelected,
    label,
    errors,
    helperText,
    multiple,
    handleOnChange,
    fetchDataUrl,
    color = 'default',
    disabled = false,
}: SelectComponentProps) => {
    const [isLoading, setIsLoading] = useState(false);
    const [searchValue, setSearchValue] = useState('');
    const [resultData, setResultData] = useState(data ?? []);
    const [open, setOpen] = useState(false);

    const listItems = useMemo(() => {
        const raw = !fetchDataUrl ? (data ?? []) : resultData;

        return (raw ?? []).map((item: any) => ({
            ...item,
            value: item.value !== undefined ? item.value : item.id,
            label: item.label !== undefined ? item.label : item.name,
        }));
    }, [data, fetchDataUrl, resultData]);

    const isSelected = (value: string | number) => {
        return Array.isArray(dataSelected)
            ? dataSelected.map(String).includes(String(value))
            : String(dataSelected) === String(value);
    };

    const toggleSelect = (value: any) => {
        if (multiple) {
            if (value === '') {
                handleOnChange([]);

                return;
            }

            const selectedArray = Array.isArray(dataSelected)
                ? [...dataSelected]
                : [];

            const index = selectedArray.findIndex(
                (item) => String(item) === String(value),
            );

            if (index >= 0) {
                selectedArray.splice(index, 1);
            } else {
                selectedArray.push(value);
            }

            handleOnChange(selectedArray);
        } else {
            handleOnChange(value);
            setOpen(false);
        }
    };

    const renderPlaceholder = useMemo(() => {
        if (multiple) {
            const selectedLabels = listItems
                .filter((item: any) =>
                    Array.isArray(dataSelected)
                        ? dataSelected.map(String).includes(String(item.value))
                        : false,
                )
                .map((item: any) => item.label);

            return selectedLabels.length > 0
                ? selectedLabels.join(', ')
                : placeholder;
        } else {
            const selectedLabel = listItems.find(
                (item: any) => String(item.value) === String(dataSelected),
            )?.label;

            return selectedLabel || placeholder;
        }
    }, [dataSelected, listItems, multiple, placeholder]);

    // ✅ fetch data (API mode)
    const fetchData = useCallback(async () => {
        if (!fetchDataUrl) {
            return;
        }

        if (searchValue.length < 3) {
            return;
        }

        setIsLoading(true);

        try {
            const response = await axios.get(fetchDataUrl, {
                params: {
                    globalSearch: searchValue,
                },
            });

            const mapped =
                response.data?.map((item: any) => ({
                    value: item.id,
                    label: item.name,
                })) ?? [];

            setResultData(mapped.slice(0, 10));
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    }, [fetchDataUrl, searchValue]);

    useEffect(() => {
        if (!fetchDataUrl) {
            return;
        }

        const delay = setTimeout(() => {
            fetchData();
        }, 500);

        return () => clearTimeout(delay);
    }, [fetchData, fetchDataUrl]);

    return (
        <Field>
            {/* LABEL */}
            <div className="flex flex-row items-center justify-between">
                {label && <FieldLabel htmlFor={label}>{label}</FieldLabel>}
            </div>

            <Popover
                open={disabled ? false : open}
                onOpenChange={(nextOpen) => !disabled && setOpen(nextOpen)}
            >
                <PopoverTrigger asChild>
                    <Button
                        variant="outline"
                        role="combobox"
                        disabled={disabled}
                        className={cn(
                            'relative w-full justify-between',
                            variants[color],
                        )}
                    >
                        <span
                            className={`truncate text-left ${
                                !dataSelected ||
                                (Array.isArray(dataSelected) &&
                                    dataSelected.length === 0)
                                    ? 'text-gray-500'
                                    : ''
                            }`}
                        >
                            {renderPlaceholder}
                        </span>
                        <ChevronsUpDown className="opacity-50" />
                    </Button>
                </PopoverTrigger>

                <PopoverContent
                    className="w-[var(--radix-popover-trigger-width)] min-w-[280px] p-0"
                    align="start"
                >
                    <Command>
                        <CommandInput
                            placeholder="Cari..."
                            className="h-9"
                            onValueChange={(value: any) =>
                                setSearchValue(value)
                            }
                        />
                        <CommandList className="max-h-64 overflow-y-auto">
                            {isLoading && (
                                <div className="p-2 text-center text-sm text-muted-foreground">
                                    Memuat...
                                </div>
                            )}

                            {!isLoading && listItems.length === 0 && (
                                <CommandEmpty>
                                    Tidak ada data ditemukan.
                                </CommandEmpty>
                            )}
                            <CommandGroup>
                                <CommandItem onSelect={() => toggleSelect('')}>
                                    <span className="text-muted-foreground italic">
                                        -- Kosongkan Pilihan --
                                    </span>
                                </CommandItem>
                                {listItems.map((item: any, i: number) => (
                                    <CommandItem
                                        key={i}
                                        value={`${item.label} ${item.value}`}
                                        onSelect={() =>
                                            toggleSelect(item.value)
                                        }
                                    >
                                        {item.label}
                                        <Check
                                            className={`ml-auto h-4 w-4 ${
                                                isSelected(item.value)
                                                    ? 'opacity-100'
                                                    : 'opacity-0'
                                            }`}
                                        />
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>

            {/* HELPER */}
            {helperText && (
                <FieldDescription
                    className={`flex items-center space-x-2 ${
                        errors ? 'text-destructive' : 'text-yellow-500'
                    }`}
                >
                    <InfoIcon className="h-4 w-4" />
                    <span>{helperText}</span>
                </FieldDescription>
            )}
        </Field>
    );
};
