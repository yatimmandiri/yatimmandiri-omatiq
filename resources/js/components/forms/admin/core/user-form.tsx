import { ButtonComponent } from '@/components/partials/button-component';
import { InputTextComponent } from '@/components/partials/input-component';
import { SelectComponent } from '@/components/partials/select-component';
import users from '@/routes/admin/core/users';
import { Fieldset } from '@headlessui/react';
import { useForm, usePage } from '@inertiajs/react';
import { EyeClosedIcon, EyeIcon, SaveIcon } from 'lucide-react';
import { useState } from 'react';

export const UserForm = ({ dataId }: { dataId?: number }) => {
    const { user, roles } = usePage<any>().props;

    const { data, setData, post, put, processing, errors, transform } = useForm(
        {
            saveBack: 'false',
            name: user?.name || '',
            email: user?.email || '',
            phone: user?.phone || '',
            branch: user?.branch || '',
            password: '',
            password_confirmation: '',
            roles: (user?.roles?.map((r: any) => String(r.id)) ||
                []) as string[],
        },
    );

    // transformData
    transform((data: any) => ({
        ...data,
        roles: (roles ?? [])
            .filter((role: any) =>
                (data?.roles ?? []).map(String).includes(String(role?.id)),
            )
            .map((role: any) => role?.name),
        ...(dataId && { _method: 'put' }),
    }));

    const [showPassword, setShowPassword] = useState(false);
    const [showPasswordConfirmation, setShowPasswordConfirmation] =
        useState(false);

    const handleSubmit = (e: any) => {
        e.preventDefault();

        if (dataId) {
            put(users.update(dataId).url, {});
        } else {
            post(users.store().url, {});
        }
    };

    return (
        <Fieldset
            as="form"
            onSubmit={handleSubmit}
            className="flex flex-col space-y-4"
        >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <InputTextComponent
                    type="text"
                    label="Name"
                    placeholder="Name"
                    name="name"
                    value={data.name}
                    handleOnChange={(value: string) => setData('name', value)}
                    color={errors.name ? 'danger' : 'default'}
                    errors={errors.name && errors.name}
                    helperText={errors.name && errors.name}
                />
                <InputTextComponent
                    type="email"
                    label="Email"
                    placeholder="Email"
                    name="email"
                    value={data.email}
                    handleOnChange={(value: string) => setData('email', value)}
                    color={errors.email ? 'danger' : 'default'}
                    errors={errors.email && errors.email}
                    helperText={errors.email && errors.email}
                />
                <InputTextComponent
                    type="text"
                    label="No. Telepon / WhatsApp (Opsional)"
                    placeholder="Contoh: 08123456789"
                    name="phone"
                    value={data.phone}
                    handleOnChange={(value: string) => setData('phone', value)}
                    color={errors.phone ? 'danger' : 'default'}
                    errors={errors.phone && errors.phone}
                    helperText={errors.phone && errors.phone}
                />
                <SelectComponent
                    label="Role"
                    multiple={true}
                    placeholder="Pilih satu atau lebih role..."
                    data={roles.map((role: any) => ({
                        value: String(role.id),
                        label: role.name,
                    }))}
                    dataSelected={data.roles}
                    handleOnChange={(value: any) => setData('roles', value)}
                    errors={
                        errors.roles ||
                        (errors as Record<string, string | undefined>)[
                            'roles.0'
                        ] ||
                        (errors as Record<string, string | undefined>).role
                    }
                    helperText={
                        errors.roles ||
                        (errors as Record<string, string | undefined>)[
                            'roles.0'
                        ] ||
                        (errors as Record<string, string | undefined>).role ||
                        'Bisa memilih lebih dari 1 role (misal Verifikator + Driver). Hindari menggabungkan dengan role Teacher.'
                    }
                />
                <InputTextComponent
                    type="text"
                    label="Kantor Cabang (Opsional)"
                    placeholder="Contoh: Surabaya, Sidoarjo, dsb."
                    name="branch"
                    value={data.branch}
                    handleOnChange={(value: string) => setData('branch', value)}
                    color={errors.branch ? 'danger' : 'default'}
                    errors={errors.branch && errors.branch}
                    helperText={
                        errors.branch
                            ? errors.branch
                            : 'Wajib diisi untuk pengguna dengan Role Cabang agar data terfilter otomatis.'
                    }
                />
                <InputTextComponent
                    type={showPassword ? 'text' : 'password'}
                    label="Password"
                    placeholder="Password"
                    name="password"
                    value={data.password}
                    addonRight={showPassword ? EyeClosedIcon : EyeIcon}
                    handleRightAddon={() => setShowPassword(!showPassword)}
                    handleOnChange={(value: string) =>
                        setData('password', value)
                    }
                    color={errors.password ? 'danger' : 'default'}
                    errors={errors.password && errors.password}
                    helperText={errors.password && errors.password}
                    group={true}
                />
                <InputTextComponent
                    type={showPasswordConfirmation ? 'text' : 'password'}
                    label="Password Confirmation"
                    name="password_confirmation"
                    value={data.password_confirmation}
                    addonRight={
                        showPasswordConfirmation ? EyeClosedIcon : EyeIcon
                    }
                    handleRightAddon={() =>
                        setShowPasswordConfirmation(!showPasswordConfirmation)
                    }
                    handleOnChange={(value: string) =>
                        setData('password_confirmation', value)
                    }
                    color={errors.password_confirmation ? 'danger' : 'default'}
                    errors={
                        errors.password_confirmation &&
                        errors.password_confirmation
                    }
                    helperText={
                        errors.password_confirmation &&
                        errors.password_confirmation
                    }
                    group={true}
                />
            </div>
            <div className="flex justify-end space-x-4">
                <ButtonComponent
                    buttonText="Save"
                    addonLeft={SaveIcon}
                    buttonType="submit"
                    isProcessing={processing}
                    onClick={() => setData('saveBack', 'true')}
                />
            </div>
        </Fieldset>
    );
};
