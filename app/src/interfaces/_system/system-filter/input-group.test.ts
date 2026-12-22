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

async function emittedField(wrapper: ReturnType<typeof mountGroup>) {
	const events = wrapper.emitted('update:field')!;
	const [field] = events[events.length - 1] as [Record<string, any>];
	await wrapper.setProps({ field: field as any });
	return field;
}

const inputValues = (wrapper: ReturnType<typeof mountGroup>) =>
	wrapper.findAllComponents(InputComponentStub).map((c) => c.props('value'));

describe('InputGroup _in / _nin', () => {
	test('renders a bare dynamic variable as a single input when variable input is disabled', () => {
		const wrapper = mountGroup({ country: { _in: '$CURRENT_USER.country_access' } }, false);

		expect(inputValues(wrapper)).toEqual(['$CURRENT_USER.country_access']);
		expect(wrapper.find('.list').exists()).toBe(false);
		expect(wrapper.find('.variable-input-braces').exists()).toBe(false);
		expect(wrapper.findComponent({ name: 'VIcon' }).exists()).toBe(false);
	});

	test('keeps a string when the single dynamic variable input is edited', async () => {
		const wrapper = mountGroup({ country: { _in: '$CURRENT_USER.country_access' } }, false);

		wrapper.findComponent(InputComponentStub).vm.$emit('input', '$CURRENT_USER.countries');

		expect(await emittedField(wrapper)).toEqual({ country: { _in: '$CURRENT_USER.countries' } });
	});

	test('looks the same after a remount and switches back to the list when variable input is turned off', async () => {
		const first = mountGroup({ country: { _in: ['$NOW'] } }, true);
		await first.findComponent({ name: 'VIcon' }).trigger('click');
		const field = await emittedField(first);

		const remounted = mountGroup(field, true);

		for (const wrapper of [first, remounted]) {
			expect(wrapper.findAll('.variable-input-braces')).toHaveLength(2);
			expect(inputValues(wrapper)).toEqual(['$NOW']);
		}

		await remounted.findComponent({ name: 'VIcon' }).trigger('click');

		expect(await emittedField(remounted)).toEqual({ country: { _in: ['$NOW'] } });
		expect(inputValues(remounted)).toEqual(['$NOW', null]);
	});

	test('treats a comma separated string starting with a dynamic variable as a list', () => {
		const wrapper = mountGroup({ country: { _in: '$NOW,CZ' } }, false);

		expect(inputValues(wrapper)).toEqual(['$NOW', 'CZ', null]);
	});

	test('still renders an array as a list with a trailing empty input', () => {
		const wrapper = mountGroup({ country: { _in: ['CZ', 'DE'] } }, true);

		expect(wrapper.find('.list').exists()).toBe(true);
		expect(inputValues(wrapper)).toEqual(['CZ', 'DE', null]);
	});

	test('still shows braces for a {{ }} template value when variable input is enabled', () => {
		const wrapper = mountGroup({ country: { _nin: '{{$CURRENT_USER.country_access}}' } }, true);

		expect(wrapper.findAll('.variable-input-braces')).toHaveLength(2);
		expect(inputValues(wrapper)).toEqual(['$CURRENT_USER.country_access']);
	});

	test('does not crash on a non-array plain string when variable input is disabled', () => {
		const wrapper = mountGroup({ country: { _in: 'CZ,DE' } }, false);

		expect(inputValues(wrapper)).toEqual(['CZ', 'DE', null]);
	});
});
