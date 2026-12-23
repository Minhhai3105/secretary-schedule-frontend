<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PasswordField from './PasswordField.vue'
import {
  AuthError,
  changePassword,
  ProfileError,
  refreshSession,
  updateProfile,
  type AuthUser,
  type LoginResult,
} from '../services/auth'
import { passwordError } from '../utils/password'

const props = defineProps<{ open: boolean; session: LoginResult }>()
const emit = defineEmits<{
  close: []
  profileUpdated: [user: AuthUser]
  sessionUpdated: [session: LoginResult]
  sessionExpired: []
}>()
const { t } = useI18n({ useScope: 'global' })

const name = ref(props.session.user.name)
const savingProfile = ref(false)
const profileErrorKey = ref('')
const profileSaved = ref(false)

const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const savingPassword = ref(false)
const passwordErrorKey = ref('')
const passwordSaved = ref(false)

watch(
  () => props.open,
  (opened) => {
    if (!opened) return
    name.value = props.session.user.name
    profileErrorKey.value = ''
    profileSaved.value = false
    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
    passwordErrorKey.value = ''
    passwordSaved.value = false
  },
)

function closeIfIdle() {
  if (!savingProfile.value && !savingPassword.value) emit('close')
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open) closeIfIdle()
}

async function submitProfile() {
  if (savingProfile.value) return
  profileErrorKey.value = ''
  profileSaved.value = false
  const cleaned = name.value.trim()
  if (!cleaned) {
    profileErrorKey.value = 'account.nameRequired'
    return
  }
  savingProfile.value = true
  try {
    let updated: AuthUser
    try {
      updated = await updateProfile(props.session.access_token, cleaned)
    } catch (cause) {
      if (!(cause instanceof ProfileError) || cause.code !== 'unauthorized') throw cause
      const renewed = await refreshSession()
      if (!renewed) {
        emit('sessionExpired')
        return
      }
      emit('sessionUpdated', renewed)
      updated = await updateProfile(renewed.access_token, cleaned)
    }
    name.value = updated.name
    profileSaved.value = true
    emit('profileUpdated', updated)
  } catch (cause) {
    if (cause instanceof ProfileError && cause.code === 'unauthorized') {
      emit('sessionExpired')
    } else if (cause instanceof ProfileError && cause.code === 'validation') {
      profileErrorKey.value = 'account.nameRequired'
    } else if (cause instanceof ProfileError && cause.code === 'rateLimited') {
      profileErrorKey.value = 'errors.rateLimited'
    } else if (
      (cause instanceof ProfileError && cause.code === 'network')
      || (cause instanceof AuthError && cause.code === 'restoreNetwork')
    ) {
      profileErrorKey.value = 'errors.network'
    } else {
      profileErrorKey.value = 'account.profileError'
    }
  } finally {
    savingProfile.value = false
  }
}

async function submitPassword() {
  if (savingPassword.value) return
  passwordErrorKey.value = ''
  passwordSaved.value = false
  if (!currentPassword.value || !newPassword.value || !confirmPassword.value) {
    passwordErrorKey.value = 'register.required'
    return
  }
  const issue = passwordError(newPassword.value, confirmPassword.value)
  if (issue === 'length') {
    passwordErrorKey.value = 'reset.passwordLength'
    return
  }
  if (issue === 'mismatch') {
    passwordErrorKey.value = 'reset.passwordMismatch'
    return
  }
  if (newPassword.value === currentPassword.value) {
    passwordErrorKey.value = 'account.samePassword'
    return
  }
  savingPassword.value = true
  try {
    try {
      await changePassword(props.session.access_token, currentPassword.value, newPassword.value)
    } catch (cause) {
      if (!(cause instanceof ProfileError) || cause.code !== 'unauthorized') throw cause
      const renewed = await refreshSession()
      if (!renewed) {
        emit('sessionExpired')
        return
      }
      emit('sessionUpdated', renewed)
      await changePassword(renewed.access_token, currentPassword.value, newPassword.value)
    }
    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
    passwordSaved.value = true
  } catch (cause) {
    if (cause instanceof ProfileError && cause.code === 'unauthorized') {
      emit('sessionExpired')
    } else if (cause instanceof ProfileError && cause.code === 'wrongPassword') {
      passwordErrorKey.value = 'account.wrongPassword'
    } else if (cause instanceof ProfileError && cause.code === 'samePassword') {
      passwordErrorKey.value = 'account.samePassword'
    } else if (cause instanceof ProfileError && cause.code === 'rateLimited') {
      passwordErrorKey.value = 'errors.rateLimited'
    } else if (
      (cause instanceof ProfileError && cause.code === 'network')
      || (cause instanceof AuthError && cause.code === 'restoreNetwork')
    ) {
      passwordErrorKey.value = 'errors.network'
    } else {
      passwordErrorKey.value = 'account.passwordError'
    }
  } finally {
    savingPassword.value = false
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div v-if="props.open" class="workspace-modal-backdrop" role="dialog" aria-modal="true"
    aria-labelledby="account-modal-title" @click.self="closeIfIdle">
    <div class="workspace-modal account-modal">
      <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
        <div>
          <h2 id="account-modal-title">{{ t('account.title') }}</h2>
          <p class="mb-2">{{ t('account.subtitle') }}</p>
        </div>
        <button class="btn-close" type="button" :aria-label="t('account.close')"
          :disabled="savingProfile || savingPassword" @click="closeIfIdle" />
      </div>

      <form class="mb-4" novalidate @submit.prevent="submitProfile">
        <fieldset :disabled="savingProfile">
          <div class="mb-2">
            <label class="form-label" for="account-email">{{ t('common.email') }}</label>
            <input id="account-email" class="form-control" type="email" :value="props.session.user.email" readonly disabled />
          </div>
          <div class="mb-3">
            <label class="form-label" for="account-name">{{ t('account.nameLabel') }}</label>
            <input id="account-name" v-model="name" class="form-control" maxlength="255" required
              :placeholder="t('account.namePlaceholder')" @input="profileSaved = false" />
          </div>
          <p v-if="profileErrorKey" class="alert alert-warning small py-2 mb-2" role="alert">{{ t(profileErrorKey) }}</p>
          <p v-if="profileSaved" class="alert alert-success small py-2 mb-2" role="status">{{ t('account.profileSaved') }}</p>
          <button class="btn btn-primary btn-sm" type="submit"
            :disabled="savingProfile || name.trim() === props.session.user.name">
            {{ t(savingProfile ? 'account.savingProfile' : 'account.saveProfile') }}
          </button>
        </fieldset>
      </form>

      <hr class="my-3" />

      <form novalidate @submit.prevent="submitPassword">
        <fieldset :disabled="savingPassword">
          <h3 class="h6 fw-bold mb-2">{{ t('account.passwordSection') }}</h3>
          <p class="small workspace-meta mb-3">{{ t('account.passwordHint') }}</p>
          <div class="mb-2">
            <PasswordField id="account-current-password" v-model="currentPassword"
              :label="t('account.currentPassword')" autocomplete="current-password"
              :disabled="savingPassword" :maxlength="128" />
          </div>
          <div class="mb-2">
            <PasswordField id="account-new-password" v-model="newPassword"
              :label="t('account.newPassword')" autocomplete="new-password"
              :disabled="savingPassword" :minlength="8" :maxlength="128" />
          </div>
          <div class="mb-3">
            <PasswordField id="account-confirm-password" v-model="confirmPassword"
              :label="t('account.confirmPassword')" autocomplete="new-password"
              :disabled="savingPassword" :minlength="8" :maxlength="128" />
          </div>
          <p v-if="passwordErrorKey" class="alert alert-warning small py-2 mb-2" role="alert">{{ t(passwordErrorKey) }}</p>
          <p v-if="passwordSaved" class="alert alert-success small py-2 mb-2" role="status">{{ t('account.passwordChanged') }}</p>
          <div class="workspace-modal-actions">
            <button class="btn btn-outline-secondary btn-sm" type="button"
              :disabled="savingProfile || savingPassword" @click="closeIfIdle">
              {{ t('account.close') }}
            </button>
            <button class="btn btn-primary btn-sm" type="submit" :disabled="savingPassword">
              {{ t(savingPassword ? 'account.changingPassword' : 'account.changePassword') }}
            </button>
          </div>
        </fieldset>
      </form>
    </div>
  </div>
</template>
