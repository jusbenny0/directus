import { createTestingPinia } from '@pinia/testing';
import { mount } from '@vue/test-utils';
import { describe, expect, test, vi } from 'vitest';
import { defineComponent } from 'vue';
import InputGroup from './input-group.vue';
import { i18n } from '@/lang';
import { useFieldsStore } from '@/stores/fields';

vi.mock('@/composables/use-fake-version-field', () => ({
	useFakeVersionField: () => ({ fakeVersionField: { value: null } }),
}));

vi.mock('@directus/composables', () => ({
	useCollection: () => ({ info: { value: null } }),
}));

const InputComponentStub = defineComponent({
	name: 'InputComponent',
	props: { is: { type: String, default: undefined }, value: { type: null, default: undefined } },
	template: '<input class="input-stub" />',
});

function mountGroup(field: Record<string, any>, variableInputEnabled: boolean) {
	const pinia = createTestingPinia({ createSpy: vi.fn });

	vi.mocked(useFieldsStore().getField).mockReturnValue({
		collection: 'articles',
		field: 'country',
		name: 'Country',
		type: 'string',
	} as any);

	return mount(InputGroup, {
		props: { field, collection: 'articles', variableInputEnabled },
		global: {
			plugins: [i18n, pinia],
			directives: { tooltip: () => undefined },
			stubs: { VIcon: true, InputComponent: InputComponentStub },
		},
	});
}

describe('InputGroup _in / _nin', () => {
	test.each([true, false])(
		'renders a bare dynamic variable as a single input without braces (variableInputEnabled: %s)',
		(enabled) => {
			const wrapper = mountGroup({ country: { _in: '$CURRENT_USER.country_access' } }, enabled);
			const inputs = wrapper.findAllComponents(InputComponentStub);

			expect(inputs).toHaveLength(1);
			expect(inputs[0]!.props('value')).toBe('$CURRENT_USER.country_access');
			expect(wrapper.find('.variable-input-braces').exists()).toBe(false);
			expect(wrapper.find('.list').exists()).toBe(false);
		},
	);

	test('hides the variable input toggle for a bare dynamic variable', () => {
		const wrapper = mountGroup({ country: { _in: '$CURRENT_USER.country_access' } }, true);

		expect(wrapper.findComponent({ name: 'VIcon' }).exists()).toBe(false);
	});

	test('shows the variable input toggle for a regular list', () => {
		const wrapper = mountGroup({ country: { _in: ['CZ'] } }, true);

		expect(wrapper.findComponent({ name: 'VIcon' }).exists()).toBe(true);
	});

	test('keeps the toggle after switching a list holding a dynamic variable to variable input', async () => {
		const wrapper = mountGroup({ country: { _in: ['$NOW'] } }, true);

		await wrapper.findComponent({ name: 'VIcon' }).trigger('click');
		const [updated] = wrapper.emitted('update:field')![0] as [Record<string, any>];
		await wrapper.setProps({ field: updated });

		expect(wrapper.findAll('.variable-input-braces')).toHaveLength(2);
		expect(wrapper.findComponent({ name: 'VIcon' }).exists()).toBe(true);
	});

	test('still renders an array as a list with a trailing empty input', () => {
		const wrapper = mountGroup({ country: { _in: ['CZ', 'DE'] } }, true);
		const values = wrapper.findAllComponents(InputComponentStub).map((c) => c.props('value'));

		expect(wrapper.find('.list').exists()).toBe(true);
		expect(values).toEqual(['CZ', 'DE', null]);
	});

	test('still shows braces for a {{ }} template value when variable input is enabled', () => {
		const wrapper = mountGroup({ country: { _nin: '{{$CURRENT_USER.country_access}}' } }, true);

		expect(wrapper.findAll('.variable-input-braces')).toHaveLength(2);
		expect(wrapper.findComponent(InputComponentStub).props('value')).toBe('$CURRENT_USER.country_access');
	});

	test('does not crash on a non-array plain string when variable input is disabled', () => {
		const wrapper = mountGroup({ country: { _in: 'CZ' } }, false);

		expect(wrapper.findAllComponents(InputComponentStub).map((c) => c.props('value'))).toEqual(['CZ', null]);
	});
});
