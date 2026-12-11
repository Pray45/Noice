package com.noice.player

object PlayerEvents {
    @Volatile
    var sink: ((String, Map<String, Any?>) -> Unit)? = null

    fun emit(name: String, payload: Map<String, Any?>): Boolean {
        val current = sink ?: return false
        current(name, payload)
        return true
    }
}
